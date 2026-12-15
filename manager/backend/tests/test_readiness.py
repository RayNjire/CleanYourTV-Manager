"""Readiness and API boundary checks using fake tools, never a TV."""
import asyncio
import importlib
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from backend import readiness

api = importlib.import_module('backend.app')


def request(path, method='GET', body=None, headers=None):
    async def run():
        sent = []
        received = False
        async def receive():
            nonlocal received
            if not received:
                received = True
                return {'type': 'http.request', 'body': json.dumps(body).encode() if body is not None else b'', 'more_body': False}
            await asyncio.Event().wait()
        async def send(message):
            sent.append(message)
        values = {'host': '127.0.0.1:5188', 'content-type': 'application/json', **(headers or {})}
        await api.app({'type': 'http', 'asgi': {'version': '3.0'}, 'http_version': '1.1', 'method': method,
                       'scheme': 'http', 'path': path, 'raw_path': path.encode(), 'query_string': b'',
                       'root_path': '', 'headers': [(key.encode(), value.encode('latin-1')) for key, value in values.items()],
                       'client': ('127.0.0.1', 12345), 'server': ('127.0.0.1', 5188)}, receive, send)
        status = next(item['status'] for item in sent if item['type'] == 'http.response.start')
        data = b''.join(item.get('body', b'') for item in sent if item['type'] == 'http.response.body')
        return status, json.loads(data) if data else None
    return asyncio.run(run())


class ToolChecks(unittest.TestCase):
    def test_packaged_checker_looks_for_a_separate_python(self):
        with patch.object(readiness.sys, 'frozen', True, create=True), patch.object(readiness.shutil, 'which', return_value=None):
            self.assertEqual(readiness.check_python()['status'], 'missing')
        with patch.object(readiness.sys, 'frozen', True, create=True), patch.object(readiness.shutil, 'which', return_value='python.exe'), patch.object(readiness, 'version_output', return_value='Python 3.12.3') as probe:
            check = readiness.check_python()
            self.assertEqual(check['status'], 'passed')
            self.assertEqual(check['location'], 'python.exe')
            probe.assert_called_once_with('python.exe', '--version')
        with patch.object(readiness.sys, 'frozen', True, create=True), patch.object(readiness.shutil, 'which', return_value='python.exe'), patch.object(readiness, 'version_output', return_value='Python 3.10.9'):
            self.assertEqual(readiness.check_python()['status'], 'incompatible')

    def test_adb_runs_version_only_and_reports_missing_or_timeout(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            adb = root / 'platform-tools' / ('adb.exe' if os.name == 'nt' else 'adb')
            adb.parent.mkdir(); adb.touch()
            with patch.object(readiness.shutil, 'which', return_value=None), patch.object(readiness, 'version_output', return_value='Android Debug Bridge version 1.0.41') as probe:
                self.assertEqual(readiness.check_adb([root])['status'], 'passed')
                probe.assert_called_once_with(adb, 'version')
            with patch.object(readiness.shutil, 'which', return_value=None), patch.object(readiness, 'version_output', side_effect=subprocess.TimeoutExpired('adb', 5)):
                self.assertEqual(readiness.check_adb([root])['status'], 'error')
            with patch.object(readiness.shutil, 'which', return_value=None):
                self.assertEqual(readiness.check_adb([])['status'], 'missing')

    def test_java_prefers_complete_jdk17_over_newer_runtime(self):
        with tempfile.TemporaryDirectory() as folder:
            newer, compatible = Path(folder) / 'jdk25', Path(folder) / 'jdk17'
            suffix = '.exe' if os.name == 'nt' else ''
            for home in (newer, compatible):
                (home / 'bin').mkdir(parents=True)
                for name in ('java', 'javac'): (home / 'bin' / (name + suffix)).touch()
            def version(executable, argument):
                self.assertEqual(argument, '--version')
                return ('javac ' if executable.stem == 'javac' else 'openjdk ') + ('17.0.12' if compatible in executable.parents else '25.0.1')
            with patch.object(readiness, 'java_homes', return_value=[newer, compatible]), patch.object(readiness, 'version_output', side_effect=version):
                self.assertEqual(readiness.check_java()['location'], str(compatible))
                (compatible / 'bin' / ('javac' + suffix)).unlink()
                self.assertEqual(readiness.check_java()['status'], 'incompatible')

    def test_sdk_requires_exact_platform_and_build_files(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            self.assertEqual(readiness.check_sdk([root])['status'], 'incompatible')
            paths = ['platforms/android-34/android.jar'] + ['build-tools/34.0.0/' + name for name in (('aapt2.exe', 'apksigner.bat', 'd8.bat') if os.name == 'nt' else ('aapt2', 'apksigner', 'd8'))]
            for name in paths:
                target = root / name; target.parent.mkdir(parents=True, exist_ok=True); target.touch()
            self.assertEqual(readiness.check_sdk([root])['status'], 'passed')

    def test_existing_route_never_probes_build_tools(self):
        with patch.object(readiness, 'sdk_roots', return_value=[]), patch.object(readiness, 'check_adb', return_value=readiness.result('adb', 'missing', 'Not found')), patch.object(readiness, 'check_java') as java, patch.object(readiness, 'check_sdk') as sdk:
            result = readiness.inspect_computer('existing')
            self.assertEqual([item['id'] for item in result['checks']], ['python', 'adb'])
            self.assertFalse(result['ready']); java.assert_not_called(); sdk.assert_not_called()
        with self.assertRaises(ValueError): readiness.inspect_computer('skip')

    def test_version_probe_uses_argv_timeout_and_no_shell(self):
        with patch.object(readiness.subprocess, 'run', return_value=subprocess.CompletedProcess([], 0, 'version', '')) as run:
            self.assertEqual(readiness.version_output(Path('fake tool.exe'), '--version'), 'version')
            self.assertEqual(run.call_args.args[0], ['fake tool.exe', '--version'])
            self.assertEqual(run.call_args.kwargs['timeout'], 5)
            self.assertNotIn('shell', run.call_args.kwargs)


class ApiBoundaries(unittest.TestCase):
    def test_only_desktop_startup_announces_ready(self):
        with patch.dict(os.environ, {'CYTV_DESKTOP': '1'}), patch('sys.stdout', new_callable=io.StringIO) as output:
            api.announce_desktop_startup()
            self.assertEqual(output.getvalue(), 'CYTV_READY\n')
        with patch.dict(os.environ, {'CYTV_DESKTOP': '0'}), patch('sys.stdout', new_callable=io.StringIO) as output:
            api.announce_desktop_startup()
            self.assertEqual(output.getvalue(), '')

    def test_rejects_untrusted_hosts_origins_and_cross_site_fetches(self):
        for headers in ({'host': 'attacker.test'}, {'origin': 'https://attacker.test'}, {'sec-fetch-site': 'cross-site'}):
            self.assertEqual(request('/api/health', headers=headers)[0], 403)
        self.assertFalse(request('/api/health')[1]['tvOperations'])

    def test_session_and_readiness_require_same_origin_token(self):
        self.assertEqual(request('/api/session')[0], 403)
        token = request('/api/session', headers={'x-cytv-client': '1'})[1]['token']
        good = {'origin': 'http://127.0.0.1:5187', 'x-cytv-token': token}
        for headers in ({}, {'origin': good['origin'], 'x-cytv-token': 'wrong'}, {'origin': good['origin'], 'x-cytv-token': '\u00e9'}):
            self.assertEqual(request('/api/readiness', 'POST', {'route': 'new'}, headers)[0], 403)
        with patch.object(api, 'inspect_computer', return_value={'checks': [], 'ready': False}) as inspect:
            self.assertEqual(request('/api/readiness', 'POST', {'route': 'existing'}, good)[0], 200)
            inspect.assert_called_once_with('existing')
            for body in ({'route': 'new', 'skip': True}, {'route': 'demo'}, {'route': 'new', 'command': 'adb devices'}):
                self.assertEqual(request('/api/readiness', 'POST', body, good)[0], 422)
            self.assertEqual(inspect.call_count, 1)

    def test_busy_and_unreadable_tools_are_retryable_errors(self):
        headers = {'origin': 'http://127.0.0.1:5187', 'x-cytv-token': api.token}
        api.check_lock.acquire()
        try: self.assertEqual(request('/api/readiness', 'POST', {'route': 'new'}, headers)[0], 409)
        finally: api.check_lock.release()
        with patch.object(api, 'inspect_computer', side_effect=OSError('unreadable')):
            self.assertEqual(request('/api/readiness', 'POST', {'route': 'new'}, headers)[0], 503)
        self.assertFalse(api.check_lock.locked())


if __name__ == '__main__':
    unittest.main()
