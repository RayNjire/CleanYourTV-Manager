const { spawn } = require('node:child_process');

// Only trust a readiness message from the child we started, never an existing port occupant.
function startService(command, args, options, timeout = 30000) {
  return new Promise((resolve, reject) => {
    let ready = false;
    let buffer = '';
    const child = spawn(command, args, { ...options, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => fail('The local checker did not start in time.'), timeout);
    function fail(message) {
      if (ready) return;
      ready = true;
      clearTimeout(timer);
      child.kill();
      reject(new Error(message));
    }
    child.once('error', () => fail('The local checker could not be started.'));
    child.once('exit', () => fail('The local checker stopped before it was ready. Port 5187 may already be in use.'));
    child.stderr.resume();
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer = (buffer + chunk).slice(-4096);
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      if (!ready && lines.includes('CYTV_READY')) {
        ready = true;
        clearTimeout(timer);
        resolve(child);
      }
    });
  });
}

module.exports = { startService };
