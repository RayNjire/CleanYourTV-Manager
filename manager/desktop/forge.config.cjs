const path = require('node:path');

module.exports = {
  packagerConfig: {
    asar: true,
    ignore: [/^\/build($|\/)/, /^\/out($|\/)/, /^\/tests($|\/)/],
    ...(process.env.CYTV_ELECTRON_ZIP_DIR ? { electronZipDir: process.env.CYTV_ELECTRON_ZIP_DIR } : {}),
    extraResource: [path.join(__dirname, 'build', 'manager-service'), path.join(__dirname, '..', 'frontend', 'dist')],
    executableName: 'CleanYourTVManager',
  },
  makers: [{ name: '@electron-forge/maker-squirrel', config: { name: 'CleanYourTVManager', setupExe: 'Clean Your TV Manager Setup.exe' } }],
};
