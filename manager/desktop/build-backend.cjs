const { spawnSync } = require('node:child_process');
const path = require('node:path');

if (process.platform !== 'win32') {
  console.error('Build the Windows checker on Windows.');
  process.exit(1);
}

const python = path.join(__dirname, '..', '.venv', 'Scripts', 'python.exe');
const result = spawnSync(python, [
  '-m', 'PyInstaller', '--noconfirm', '--onedir', '--console',
  '--name', 'manager-service', '--distpath', path.join(__dirname, 'build'),
  '--workpath', path.join(__dirname, 'build', 'pyinstaller'), '--specpath', path.join(__dirname, 'build'),
  '--paths', path.join(__dirname, '..'), '--collect-submodules', 'uvicorn',
  path.join(__dirname, 'service-entry.py'),
], { stdio: 'inherit', cwd: __dirname });
if (result.error) console.error(`Unable to start Python: ${result.error.message}`);
process.exit(result.status ?? 1);
