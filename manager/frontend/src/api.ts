export type ToolId = 'python' | 'adb' | 'java' | 'sdk';
export type ToolCheck = { id: ToolId; status: 'passed' | 'missing' | 'incompatible' | 'error'; message: string; version: string | null; location: string | null };
export type Readiness = { checks: ToolCheck[]; ready: boolean; checkedAt: string };

async function responseJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'The local service did not respond. Close the manager window, start it again with Start Manager.cmd, then select Check again.');
  }
  return response.json();
}

export async function checkComputer(route: 'new' | 'existing', signal: AbortSignal): Promise<Readiness> {
  const session = await responseJson(await fetch('/api/session', { headers: { 'X-CYTV-Client': '1' }, cache: 'no-store', signal }));
  if (!session || typeof session !== 'object' || !('token' in session) || typeof session.token !== 'string') throw new Error('The local service returned an invalid session. Restart the manager and retry.');
  const body = await responseJson(await fetch('/api/readiness', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CYTV-Token': session.token }, body: JSON.stringify({ route }), signal }));
  const expected = route === 'new' ? ['python', 'adb', 'java', 'sdk'] : ['python', 'adb'];
  if (!body || typeof body !== 'object' || !('checks' in body) || !Array.isArray(body.checks) || body.checks.length !== expected.length
      || !body.checks.every((check, index) => check && check.id === expected[index] && ['passed', 'missing', 'incompatible', 'error'].includes(check.status)
        && typeof check.message === 'string' && (check.version === null || typeof check.version === 'string') && (check.location === null || typeof check.location === 'string'))) {
    throw new Error('The local service returned incomplete check results. Retry before continuing.');
  }
  const checks = body.checks as ToolCheck[];
  return { checks, ready: checks.every((check) => check.status === 'passed'), checkedAt: 'checkedAt' in body && typeof body.checkedAt === 'string' ? body.checkedAt : '' };
}
