// Packaging with Electron Forge. `pnpm run package` builds, then writes an unpacked app to out/.
// Add makers (zip, deb, squirrel, dmg...) per target OS when you start distributing.
const { FusesPlugin } = require("@electron-forge/plugin-fuses")
const { FuseV1Options, FuseVersion } = require("@electron/fuses")

module.exports = {
  packagerConfig: {
    name: "Desktop Starter",
    executableName: "desktop-starter",
    asar: true,
    // Ship only the build output and package.json. Everything is bundled, so node_modules is not needed.
    ignore: (file) => file !== "" && !(file === "/package.json" || file === "/dist" || file.startsWith("/dist/")),
  },
  makers: [],
  plugins: [
    // Fuses turn off Electron features this app does not use, so they cannot be abused later.
    new FusesPlugin({
      version: FuseVersion.V1,
      // Packaging fails if an Electron upgrade adds a fuse that is not decided on here.
      strictlyRequireAllFuses: true,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
      // The renderer is served from app://, not file://, so file pages need no extra privileges.
      [FuseV1Options.GrantFileProtocolExtraPrivileges]: false,
      // Electron's defaults: no custom V8 snapshot is shipped, and WebAssembly keeps its fast bounds checks.
      [FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]: false,
      [FuseV1Options.WasmTrapHandlers]: true,
    }),
  ],
}
