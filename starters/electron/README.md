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
pnpm run typecheck      # tsc -b over the app, Electron code and tests (the build does not do this)
pnpm run lint
pnpm test               # unit tests for the main-process logic (no Electron needed)
pnpm run test:e2e       # builds, then drives the real app (hidden window)
pnpm run package        # build + Electron Forge: unpacked app in out/
pnpm run test:packaged  # smoke-test the packaged binary (run `package` first)
pnpm run preflight <id> # can these catalog items be installed and type-checked here? In a throwaway copy, up to 6 minutes
pnpm run reuse          # lines in use from Personal UI, from shadcn and from this app; unused files apart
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
  desktop/electron-adapter.ts   turns window.desktop into the shared DesktopAdapter; an app's own capabilities go beside it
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
2. Implement the handler in `electron/main/handlers.ts` with its dependencies injected (add them to `HandlerDeps`, and pass
   the real ones in `electron/main/index.ts`), and add unit tests.
3. Expose a method in `electron/preload/index.ts` that calls it. Never expose `ipcRenderer` or a generic `invoke`.
4. Give the renderer a method for it in `src/desktop/`, beside `electron-adapter.ts` (see below).
5. Add an e2e test, including what happens with invalid input and with a hostile page. Two existing tests list every
   channel (`tests/unit/handlers.test.ts`) and every `window.desktop` method (`tests/e2e/app.test.ts`) and fail until you add
   the new name; the first also needs a stub for a new dependency in its `setup`. Change nothing else in the security tests.

**Step 4, in this app.** The `DesktopAdapter` in `src/registry/` is shared by every app, so leave it as it is. Put the app's own
capabilities in, for example, `src/desktop/app-desktop.ts`:

```ts
export interface AppDesktop {
  setBadge(count: number): Promise<void>
}

/** Without a bridge (`pnpm run web`) the app gets the fallback. */
export function createAppDesktop(bridge?: Pick<DesktopBridge, "setBadge">): AppDesktop {
  if (!bridge) return { setBadge: async () => undefined }
  return { setBadge: (count) => bridge.setBadge(count) }
}

export const AppDesktopContext = createContext<AppDesktop | null>(null)
```

Add a `useAppDesktop()` hook that throws outside the context, as `useDesktop()` does. In `src/main.tsx`, create it once from
`window.desktop` and wrap `<App />` in `<AppDesktopContext value={appDesktop}>`. Only `src/main.tsx` reads `window.desktop`;
features use the hook.

**Useful to other apps too?** Build it here the same way and list it as a catalog candidate. If the owner accepts it, it is added
to the `desktop-adapter` item in the personal-ui repository, with a browser fallback, and comes back with an update.

Rules of thumb: take nothing from the renderer that you can decide in the main process; never accept a path; cap sizes;
return `AppError` for things the user should hear about and let everything else become a generic `INTERNAL`.

## Update the design system

```bash
# with the registry served (run `npm run dev` in the personal-ui repo; it serves /r/*.json on port 5173)
node scripts/ui.mjs updates                          # what is installed, what is newer, what was edited here; writes nothing
node scripts/ui.mjs update <item...> --dry-run       # the files it would add, replace and skip; writes nothing
node scripts/ui.mjs update <item...>
git diff                                             # then pnpm run typecheck and pnpm run test
```

`update` replaces only files that nobody edited here, and keeps files that only this app changed. When a file was edited
here and changed in the registry, or nothing records what was installed, it changes nothing and names it. Then look at
`git status` and `git log --oneline -- <file>`, and if there are local changes, ask the owner. Merge what you want by hand
and run `update <item...> --keep <file>` (your file stays), or `--overwrite` to take the registry's and lose the edits.
It also prints the change notes: what the app's own code may need. Commit first: there is no backup after `--overwrite`.
An update can change a shared file that other items use, and `--skip-theme` must be given each time.

`install <item>` adds something new. If `updates` is an unknown command, get the newer CLI first:
`npx shadcn@4.24.1 add @personal-ui/ui-cli --overwrite`.

**Workflow files** are not registry items, so no command updates them. The newer ones are in the personal-ui repository,
folder `starters/electron` (`PLAN.md` says where that repository is). Compare before copying. `.claude/skills`,
`.claude/agents`, `scripts/review.mjs`, `scripts/preflight.mjs`, `scripts/reuse.mjs`, `docs/agent-workflow.md` and
`docs/design-guide.md` may be replaced if this app did not change them; merge `AGENTS.md` and `electron/*` by hand; never copy `APP_SPEC.md`, `PLAN.md`
or `tests/screens.json`. Commands: personal-ui's `docs/ai-integration.md`, "Update workflow files".

To add the close guard to an existing app, copy both parts from `electron/main/window.ts`: the `will-prevent-unload` handler,
and the `close` listener with its `asking` flag. Without the handler, a page that uses `beforeunload` cannot be closed and
nothing says why. Without the listener, a second close request while the question is open closes the window even on Cancel,
and the unsaved work is lost.

The review's newer flags (`--views`, `--baseline`) and steps (`inView`, `hover`, `focus`) need the newer
`scripts/review.mjs`. `--baseline` takes a folder outside `--out`: copy `out/review` elsewhere first.

The app's colours are kept, also with `--overwrite`: an install or update only adds missing tokens. `install calm-theme --overwrite` resets
them, and the density and `color-scheme` rules, to the design system's.

If an install or update fails, it puts its files back and names any it could not. `node_modules` can still differ: run `pnpm install`. If it
says that another install is running and none is, delete the lock file it names. If it warns that an earlier install was cut off,
look at `git status` and `git diff` first.

In the diff, read `src/components/ui/` above all. Keep the `cn` package: `src/lib/utils.ts` uses it.
For toasts install `app-providers`, which brings the themed `sonner`; `sonner` itself is refused by name.

`components.json` already points `@personal-ui` at `http://127.0.0.1:5173/r/{name}.json`. Change that URL when the
registry is hosted elsewhere.

## Known limits

- Platforms:
  - Linux: unit and end-to-end tests, in a container. The packaged app could not start there with the sandbox on (see below); its
    tests passed only in a throwaway copy started without it. Run them on a normal desktop before you ship for Linux.
  - Windows: packaging and the 8 packaged tests passed on 2026-12-27 (the app starts and draws its UI, answers IPC, saves
    settings, enforces the CSP, gives the page no Node globals, and has the right files and fuses). Not run there: the unit and
    end-to-end tests, `pnpm run dev`, and by hand the menus, file dialogs and window behaviour.
  - macOS: untested.
- No code signing, notarization, installers (`makers` is empty) or auto-update yet.
- One window. Native title bar and window controls.
- On Linux the packaged app needs either user namespaces or a setuid `chrome-sandbox` to run with the sandbox on; some
  distributions restrict both for unpacked apps.
- `pnpm audit` reports nothing, but only because `pnpm-workspace.yaml` overrides `tar` to a patched release for Forge's
  native-module tooling (`@electron/rebuild` -> `node-gyp`). The starter has no native modules and that code is
  never shipped. Drop the override when Forge updates.
