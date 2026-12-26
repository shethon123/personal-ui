# Desktop Starter

An Electron + React + TypeScript starter for desktop apps built on the personal-ui design system. To start a new
app, run `npm run new-app` in the personal-ui repo (see its README); it copies this folder and names it. The UI comes from the private registry (installed with the shadcn CLI), and the Electron side
(window, menu, dialogs, settings, logging, IPC, packaging) is done once here, with tests.

## Run it

```bash
pnpm install
pnpm run dev            # Electron with hot reload (needs a free port; Vite picks one)
pnpm run web            # the renderer alone in a browser (uses the browser adapter, no Electron)
pnpm run build          # build main, preload and renderer into dist/
pnpm run start          # run the built app
pnpm run typecheck      # tsc -b over the app, Electron code and tests
pnpm test               # unit tests for the main-process logic (no Electron needed)
pnpm run test:e2e       # builds, then drives the real app (hidden window)
pnpm run package        # build + Electron Forge: unpacked app in out/
pnpm run test:packaged  # smoke-test the packaged binary (run `package` first)
pnpm run review         # pictures of every screen in tests/screens.json, with what is measurably wrong (out/review/report.md)
```

Use pnpm, not npm (`npm install -g pnpm` once per machine). Packages are stored once and shared by every app made from
this starter, so `node_modules` is mostly links; add packages with `pnpm add`. Settings are in `pnpm-workspace.yaml`.

Tests never show a window and never touch your real profile: `E2E_HIDE_WINDOW=1` keeps the window hidden and
`E2E_USER_DATA=<dir>` gives each run its own settings and logs.

## How it is organised

```
electron/
  shared/contracts.ts   channels, event names and zod schemas: the single description of the IPC boundary
  main/                 the privileged process: windows, menu, dialogs, settings, logs, IPC handlers
  preload/index.ts      exposes window.desktop: a fixed list of functions, nothing generic
src/                    the renderer (a normal shadcn/Vite app)
  desktop/electron-adapter.ts   the only file that knows about window.desktop
  registry/, components/ui/     installed from the registry; do not edit, re-install instead
tests/unit, tests/e2e   see above
```

The renderer talks to the host only through the `DesktopAdapter` interface from the `desktop-adapter` registry component.
In Electron the adapter is built on `window.desktop`; in a browser the item's own browser adapter is used, so
every screen also runs on the web.

## Security model

| Rule | Where it lives | Tested by |
|---|---|---|
| Context isolation on, sandbox on, no Node integration | `main/window.ts` | e2e: window preferences, no `require`/`process` in the page |
| The page gets a fixed API, no generic IPC | `preload/index.ts` | e2e: exact list of `window.desktop` keys |
| Every request is validated in the main process | `main/ipc-core.ts` + `shared/contracts.ts` | unit + e2e: invalid payloads rejected |
| Only the app's own main frame may call IPC | `main/ipc-core.ts` (`isTrustedSender`) | unit + e2e: a foreign page with the same preload is refused |
| The renderer never sends a file path | `main/files.ts` (opaque ids) | unit + e2e: paths and unknown ids rejected, 5 MB cap |
| Renderer served from `app://renderer`, not `file://` | `main/index.ts`, `security.ts` | unit (path guard, fuzzed) + e2e: only renderer files are fetchable |
| Strict Content-Security-Policy | `csp-plugin.ts`, `index.html` | e2e: policy present, inline script and eval blocked |
| No new windows, no navigation, frame or redirect away from the app, https-only external links | `main/index.ts`, `main/window.ts` | e2e |
| Permission requests denied, except writing text to the clipboard from the app's own main frame | `main/security.ts` (`isAllowedPermission`), `main/index.ts` | unit + e2e |
| Dangerous Electron features switched off (fuses) | `forge.config.cjs` | packaged test reads the fuse wire |
| Only `dist/` and `package.json` ship, in an asar | `forge.config.cjs` | packaged test lists the asar |

Errors cross the boundary as `{ ok: false, error: { code, message } }` with short, safe messages. Stack traces and
payload contents stay in the main process log.

## Add a native capability

1. Describe it in `electron/shared/contracts.ts`: add a channel with `request` and `response` schemas (and, for pushes
   from the main process, an event). Add a method to `DesktopBridge`.
2. Implement the handler in `electron/main/handlers.ts` with its dependencies injected, and add unit tests.
3. Expose a method in `electron/preload/index.ts` that calls it. Never expose `ipcRenderer` or a generic `invoke`.
4. Add it to the `DesktopAdapter` interface in the `desktop-adapter` registry component (so web and desktop stay in step), give the
   browser adapter a fallback, and map it in `src/desktop/electron-adapter.ts`.
5. Add an e2e test, including what happens with invalid input and with a hostile page.

Rules of thumb: take nothing from the renderer that you can decide in the main process; never accept a path; cap sizes;
return `AppError` for things the user should hear about and let everything else become a generic `INTERNAL`.

## Update the design system

```bash
# with the registry served (run `npm run dev` in the personal-ui repo; it serves /r/*.json on port 5173)
npx shadcn@latest add @personal-ui/<item> --overwrite
```

`components.json` already points `@personal-ui` at `http://127.0.0.1:5173/r/{name}.json`. Change that URL when the
registry is hosted elsewhere.

## Known limits

- Verified on Linux only. Windows and macOS packaging and behaviour are untested.
- No code signing, notarization, installers (`makers` is empty) or auto-update yet.
- One window. Native title bar and window controls.
- On Linux the packaged app needs either user namespaces or a setuid `chrome-sandbox` to run with the sandbox on; some
  distributions restrict both for unpacked apps.
- `pnpm audit` reports nothing, but only because `pnpm-workspace.yaml` overrides `tar` to a patched release for Forge's
  native-module tooling (`@electron/rebuild` -> `node-gyp`). The starter has no native modules and that code is
  never shipped. Drop the override when Forge updates.
