const [major, minor] = process.versions.node.split('.').map(Number);
if (major !== 24 || minor < 12) {
  console.error('Building the Windows installer requires Node.js 24.12 or newer within the Node 24 LTS series.');
  process.exit(1);
}
