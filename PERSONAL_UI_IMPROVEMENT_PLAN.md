# personal-ui improvement plan (from the Music Tagger feedback)

**Status: approved and implemented on 2026-12-29, verified again on 2026-12-30, with a check before the merge.** Section 0 says what was done; sections 1 to 6 are the plan
as it was proposed.

Source: `docs/issues/music-tagger-feedback.md`, checked against the catalog at `dc3df73` by six independent reviews (components,
patterns, UX guidance, discovery, testing, compatibility). Claims about defects were checked in source. Nothing was rendered,
built or tested, so visual and runtime behaviour still has to be reproduced; each fix starts with a failing test.
Every saving named below is an **estimate**, unless marked "measured" (counted by the feedback report, not re-counted).

## 0. Outcome

### Owner decisions
D1 complete fix for disabled buttons (the catalog now owns `button`). D2 owned `checkbox`. D3 approved items may change, with
version bumps. D4 change-review table approved as `experimental`; **image choice (PU-14) deferred** until a second app needs
it. D5 sentence removed. D6 optional Low items deferred.

### Done
PU-01 to 13, 15 to 23 (PU-20: `inView`, `hover`, `focus` only), N-1, N-2. Deferred: PU-14, 24, 25, 27, weak-match label,
shorter miss output.

Every reported defect was reproduced by a failing test before its fix, except:
- "Clear finished" is not reachable by Tab (`task-progress`): **not reproduced**; the test passed before any change.
- `audio-player` with a missing URL already reported "not playing" in Chromium.

### Where the result differs from the proposal
- PU-02: `button` is owned, not a theme rule. Its item depends on shadcn's `button` so that ours is written last, and `install`
  replaces an unedited shadcn template button unasked.
- PU-18: `max-width` and wrapping, not container queries (a container could collapse the bar).
- N-1: opt-in `syncSelection`, so an app that pages `data` from a server keeps today's behaviour.
- PU-23: two commands, `ui updates` and `ui update`, plus the guide for starter files.

### Versions
| Item | Version | Item | Version |
|---|---|---|---|
| `app-toolbar` | 1.0.0 → 1.1.0 | `status-indicator` | 1.0.0 → 1.1.0 |
| `data-table` | 1.1.0 → 1.2.0 | `task-progress` | 1.0.0 → 1.1.0 |
| `filter-bar` | 1.1.0 → 1.2.0 | `workspace-split-01` | 1.0.0 → 1.1.0 |
| `status-bar` | 1.0.0 → 1.1.0 | `workspace-frame-01` | 1.0.0 → 1.0.1 |
| `audio-player` (experimental) | 0.1.0 → 0.1.1 | `change-review` (experimental, new) | 1.0.0 |

Primitives have no version; `button`, `checkbox` and `command` carry dated change notes. Patterns have no version
(`task-focused` example, `master-detail` text). Keyword-only changes did not change a version.

### Compatibility and migration
- Existing apps get nothing until they install or update. `ui updates` lists what differs and prints the change notes.
  An app with an older CLI: "Updating an app" in `docs/ai-integration.md`.
- An edited `button.tsx` or `checkbox.tsx` stops an update until the edit is merged or `--keep` / `--overwrite` is chosen.
- Visible changes: toolbar is one Tab stop and its disabled actions stay focusable; mixed checkboxes show a dash; filter
  chips and task errors wrap; the status indicator dot sits beside the first line.
- Close guard and `review.mjs` are starter files: existing apps copy them by hand.

### Limits of the update route
An older version of an owned primitive cannot be detected (no version). Updating one item can change a shared file another
installed item uses. `--skip-theme` is not remembered.

### Verification (2026-12-29)
Lint clean; 465 unit tests; build; 185 browser tests; 93 install tests with the real shadcn CLI (3 skipped); starter type
check, lint (2 earlier warnings), 76 unit, 38 end-to-end and 8 packaged tests; preview sweep (326 previews, 0 findings);
18 screenshots by one reviewer. Two health-check warnings, neither new in kind.

**Final pass (2026-12-30)**
- **Close guard, defect found and fixed:** with the real dialog open, a second close request closed the window even after
  Cancel, losing the work. The stubbed tests had passed. `window.ts` now refuses close requests while asking. Checked with
  real window-manager close requests on the packaged Linux app: silent when clean or saved, one dialog, dismissing it keeps
  the work, asked again next time.
- **Update route:** on copies of the starter as it was before this work (old CLI and items): report and dry run write
  nothing, edited files and downgrades are refused, a failing write and SIGINT and SIGKILL runs leave no record that claims
  more than the files hold, and a rerun completes. No defect.
- **Browser timeouts:** resource contention. One Chromium per file on 16 cores against one dev server gave 20 timeouts in an
  uncapped run. `maxWorkers: 4` in `vitest.browser.config.ts`; timeouts unchanged. 4 of 5 capped full runs passed all 185; the
  other had one unexplained failure (backlog C10).
- **Packaged app:** starts, opens and closes the command palette, answers IPC, closes as above.

### Check before the merge (2026-12-30)
On a clean clone with the versions in `package-lock.json`, against `origin/main` at `dc3df73`, with the fixes below applied.

| Check | Result |
|---|---|
| Lint, type check, build | pass; 769 registry checks, 0 failed, the 2 known warnings |
| Unit | 469 passed |
| Browser | 186 passed, in the low-memory mode, as two halves |
| Preview sweep | 326 previews, 0 findings |
| Install, with the real shadcn CLI | 93 passed, 3 skipped by design (they do not apply to that kind of app) |
| Starter | type check; lint, 0 errors and 2 known warnings; 76 unit, 38 end-to-end, 8 packaged tests |

The packaged tests pass here only with `ELECTRON_DISABLE_SANDBOX=1`: the container does not allow Chromium's sandbox.
With the default settings the browser suite runs out of memory on this 6 GB machine while other work runs, and tests time out.

**Regressions of this branch, found and fixed, each with a test that failed first**
- `button`: a server component (`"rsc": true`, such as a Next.js page) could not render it, because it always passed a function as
  `className`. `next build` failed; it passes now, as on `main`. The starter has the same fix.
- `status-indicator`: stretched by a taller row, it stood at the top instead of in the middle.

**C10, the browser test that failed once: a flaky test, older than this branch.** It pressed keys before the opened dialog had
taken the focus, which a busy machine can delay. With the focus delayed on purpose the old test failed 5 of 5 times and the
fixed one 0 of 5. The output of the original failure is gone, so that it had this cause is inferred. The component was not changed.

**Unsaved-changes dialog:** checked on the packaged Linux app with the real dialog and real mouse and key events. Nothing unsaved:
closes silently. Cancel, Esc, or closing the dialog: the window and its content stay, and it asks again. Discard changes: the
app exits. The same for quit and reload, and for more close requests while the dialog is open. This replaces the earlier "not checked".

**Update route:** about 40 scenarios on real apps: edited files, downgrades, failing package managers, a full disk, registry errors,
signals and kills, dependency changes, the old CLI, two runs at once. No data loss, and no defect of this branch.

### Remaining limitations
- C11, older than this branch: after a failed and undone update, run the package manager's install before trying again, as the
  message says. Otherwise `package.json` can keep the old version while the rerun reports success.
- C12: plain `updates` stops when an installed item gained an experimental dependency; add `--include-experimental`.
- An app with a newer major version of a package than an item asks for is moved down to the item's. The dry run shows the command.
- A process killed halfway through writing one file leaves that file damaged: restore it from git.
- Windows sign-out and shutdown: the starter has no handler for them, so unsaved work may be lost without a question. Read from
  the code, not tested. `main` has no guard at all.
- Not checked: Windows, macOS, screen readers, browsers other than Chromium, and whether the new guidance changes what agents do.

### Manual checks on Windows (about 10 minutes, PowerShell)
Use a new clone: the `node_modules` of the development folder is for Linux. It needs Node 22.18 or later, and pnpm. Commit and push
the fixes above first, or the clone does not have them.

```powershell
git clone --branch improvement/music-tagger-feedback git@github.com:shethon123/personal-ui.git C:\temp\personal-ui-check
cd C:\temp\personal-ui-check\starters\electron
pnpm install
pnpm run test:e2e        # expect 38 passed
pnpm run package
pnpm run test:packaged   # expect 8 passed
pnpm run build
pnpm run start
```

1. Close the window with X. It closes without a question. Run `pnpm run start` again.
2. Press Ctrl+Shift+I and run `window.marker = "keep"; addEventListener("beforeunload", e => e.preventDefault())` in the Console.
   Then click once inside the app's page; without that click it does not ask.
3. Click X. "Discard unsaved changes?" appears. Cancel: the window stays, and `window.marker` is still `"keep"`.
4. Repeat with Alt+F4, the taskbar's Close window, and quit in the menu. Each asks. Esc keeps the window.
5. With the question open, use the taskbar's Close window again, then Cancel. There is one question, and the window stays.
6. Click X, then "Discard changes". The window closes and the command ends.
7. Optional: save your other work, repeat step 2, and sign out of Windows. Note whether it asks; see the limitation above.

### Untracked files, not part of this branch
- `pnpm-lock.yaml` (root): do not commit. The catalog uses npm; this came from running pnpm in the root on 2026-12-30, which also put
  newer packages in `node_modules` than `package-lock.json` has. Stop the dev server, delete the file, run `npm ci`, then `npm run dev`.
- `benchmarks/` and `tests/bench/`: a harness that compares agents using this catalog with agents using plain shadcn. If kept, commit
  both together on their own branch, with the `bench` and `test:bench` scripts its `SPEC.md` names and `package.json` lacks. Its 31
  tests run in `npm test` while the folder is here, so the count is 500 here and 469 in a clean checkout.

## 1. Summary

- The catalog's foundation holds. The work is: fix a few confirmed defects, make `ui info` answer for primitives, add the
  missing guidance on acting on data, and make verification proportional.
- **No new pattern** (one app is below the two-app rule, `docs/design/patterns.md`). **No new dependency. No new token.**
- At most **two new components**, both `experimental`, and only if you confirm you approved adding them (D4).
- Reaches existing apps: served data (`ui info`, search keywords). On reinstall: components, theme, CLI. **Never**: starter
  files, which is why PU-23 ships first among the guidance items.

## 2. Decisions needed from you

| # | Question | Recommendation |
|---|---|---|
| D1 | Disabled-but-focusable button (PU-02): one rule in the theme CSS, or make `button` a catalog-owned file? | **Theme rule.** Owning `button` causes install conflicts in existing apps and needs protection against upstream primitives overwriting it. The rule's limits: hover colour stays, and `--skip-theme` apps miss it |
| D2 | Make `checkbox` a catalog-owned file (PU-03)? | **Yes.** The mixed mark needs a different icon |
| D3 | Authorise changes to approved items (PU-03, 04, 05, 15, 16, 17, 18; keywords in PU-19), and keep them `approved`? | Yes. Patch version for a fix, minor for an addition or visible change. No document defines this today |
| D4 | The report says you approved **adding** PU-08 (change review) and PU-14 (image choice). Is that right? | Confirm. Both would stay `experimental` |
| D5 | `master-detail` promises in-pane loading and errors, which its example and tests do not cover (N-2) | Cut that sentence; `docs/design/system.md` section 4 already says it |
| D6 | Include the optional Low items (section 5)? | No |

Approval of this plan can be as short as "approve with the recommendations".

## 3. High priority

### PU-01 Close guard for unsaved work
- **Classification:** starter enhancement, plus a fix that makes an existing pattern true.
- **Evidence:** app added its own option and IPC channel. Verified: no `beforeunload` or `will-prevent-unload` in the starter.
- **Existing:** `task-focused` already promises to ask when the window closes; `confirm-dialog` is renderer only.
- **Change:** `will-prevent-unload` handler in main with a native "Discard unsaved changes?" (Cancel default, wording that
  also fits reload). `beforeunload` in the pattern example while dirty; document the effect. No IPC or adapter change.
  Main handler and renderer effect ship together: without the handler the window would likely refuse to close.
- **Files:** `starters/electron/electron/main/window.ts`, starter docs, `src/registry/patterns/task-focused/`.
- **Other uses:** editors, forms, importers, batch tools. **Complexity:** low.
- **Compatibility:** no API change; existing apps copy it by hand.
- **Testing:** browser test dirty and clean; starter e2e with the dialog stubbed (it blocks); try quit and reload.
- **Acceptance:** with pending work, close asks and Cancel keeps the window; with none, it closes silently.
- **Benefit (estimate):** one IPC channel and its tests less per app.

### PU-02 Focusable-disabled button looks disabled
- **Classification:** component defect.
- **Evidence:** app patched two buttons and missed a third. Verified: only `disabled:` is styled; hover and press effects
  also still apply.
- **Existing:** `button`.
- **Change:** per D1, style `[data-disabled]` for opacity and press movement, without `pointer-events: none` (tooltips).
- **Files:** the theme extraction in `scripts/build-registry.ts`, `src/index.css`, the starter's CSS.
- **Other uses:** any busy Save or Test button. **Complexity:** low (theme) or medium (owned file).
- **Compatibility:** additive with the theme rule. **Testing:** browser test in both themes, also on a button used as a
  trigger (the selector may not match there); `test:install`.
- **Acceptance:** both disabled kinds look the same; no app override needed.
- **Benefit:** removes a per-app patch.

### PU-03 Mixed checkbox mark
- **Classification:** component defect.
- **Evidence:** app overlaid a dash in one place and forgot another. Verified, and worse: `indeterminate` shows a bare tick
  with no fill.
- **Existing:** `checkbox`; `data-table` select-all passes `indeterminate`.
- **Change:** minus icon and checked fill under `data-indeterminate`. No API change (`aria-checked="mixed"` already set).
- **Files:** `src/components/ui/checkbox.tsx`, owner entry, `licenses/THIRD_PARTY.md`, `docs/contributing.md` table,
  `tests/registry/distribution.test.ts`.
- **Other uses:** select-all, grouped lists, batch edit. **Complexity:** medium (ownership).
- **Compatibility:** `data-table` header changes look; existing apps need `--overwrite`.
- **Testing:** browser test for three states, both themes; `test:install`.
- **Acceptance:** unchecked, mixed and checked differ by shape.
- **Benefit (estimate):** about 20 app lines per use.

### PU-04 `app-toolbar`: one Tab stop, centred separator
- **Classification:** component enhancement.
- **Evidence:** app has 7 overrides into internals. Verified: comment promises one Tab stop, none is managed; separator sits
  at the top; `workspace-frame-01` already patches it.
- **Existing:** `app-toolbar`; Base UI `Toolbar` is already installed.
- **Change:** build on Base UI `Toolbar`; `self-center` separator; drop the layout's patch. `size` prop with today's default
  (Medium; no new default, no new variant).
- **Files:** `app-toolbar.tsx`, `workspace-frame.tsx`.
- **Other uses:** every desktop app; `desktop-01`. **Complexity:** low to medium. Depends on PU-02.
- **Compatibility:** Tab order changes (1.1.0). Controls placed in `end` must keep their arrow keys.
- **Testing:** first toolbar browser test.
- **Acceptance:** Tab enters once; arrows move; focus survives an action becoming disabled.
- **Benefit (estimate):** removes the override block.

### PU-05 Command palette fits a 480px window
- **Classification:** component defect.
- **Evidence:** cut off at the starter's own minimum size in every review round. Source arithmetic agrees (about 492px).
- **Existing:** `command` (already catalog-owned), `command-palette`.
- **Change:** cap the list height by the viewport. Affects every `CommandList`.
- **Files:** `src/components/ui/command.tsx`, starter copy. **Other uses:** every app. **Complexity:** low.
- **Compatibility:** layout only; reinstall needed.
- **Testing:** browser test at 720x420 and 720x480.
- **Acceptance:** dialog fully inside the window, list scrolls.
- **Benefit:** ends a recurring review finding.

### PU-06 `ui info` describes primitives
- **Classification:** discovery (served data).
- **Evidence:** 44 commands printed about 428k characters of source (measured, upper bound). Verified: `info button` prints
  only export names; it also lists a "loading" state that does not exist.
- **Existing:** `ui info`, `propsFor` in the registry build.
- **Change:** read component props with the TypeScript checker (parsing `cva` alone misses `checkbox` and `dropdown-menu`);
  short curated notes in `primitives.json` for Base UI props; remove the false state; say that an app's upstream copy may
  differ.
- **Files:** `scripts/build-registry.ts`, `src/registry/primitives.json`, catalog item page text.
- **Other uses:** every app, **existing ones immediately**. **Complexity:** low to medium. A probe showed the extraction works.
- **Compatibility:** additive; no CLI reinstall.
- **Testing:** every variant key appears; output for `button`, `checkbox`, `dropdown-menu`, `input-group` under 1,200
  characters.
- **Acceptance:** variants and sizes answered without reading source.
- **Benefit (estimate):** fewer source reads, up to about 100k tokens on a build that size.

### PU-07 `audio-player` keeps the host's playing flag true
- **Classification:** defect in an experimental item.
- **Evidence:** verified: source change, `suspended`, error and rejected `play()` never call `onPlayingChange`.
- **Change:** notify from an effect on the playing state. (The report's proposal would call a parent during render.)
- **Files:** `audio-player.tsx`, version 0.1.1. **Other uses:** voice notes, sample preview. **Complexity:** low.
- **Compatibility:** experimental. **Testing:** browser test per reset path. **Acceptance:** the flag is never stale.
- **Benefit:** one bug less per adopting app. Approval of the item stays with you.

### PU-09, 10, 13 Guidance: acting on the user's data
- **Classification:** agent instructions (starter).
- **Evidence:** most rework was here: action scope, staged saving, late results replacing choices, repeated statuses.
- **Existing:** "one primary", badge and confirmation rules (not repeated). Nothing covers scope, ticked against open,
  staged saving or late results.
- **Change:** a section of about 10 lines in the starter's `AGENTS.md`:
  > - Automatic and background results are suggestions: they never replace what the user typed or chose, and an empty result
  >   never clears an earlier one.
  > - A button acting on several items says which and how many. Ticked and open items are separate; hidden ticked items are
  >   counted, never silent.
  > - Apply at once, or stage and save; do not mix silently. Staged: drafts survive moving around, Save says what it writes,
  >   failed and newer edits stay pending, leaving asks first.
  > - One primary action for the current state, the rest in a menu. Say each fact once; a row shows its most urgent status.
  > - Errors, warnings and open decisions are never hidden in a closed section or only in a toast.

  Questions go in `app-plan` (primary action per state; what starts by itself or uses the network; apply or stage),
  late-result and scope checks in `app-review`, visible checks in `usability-review`. Exceptions recorded with them: sync
  and settings apps apply at once; an explicit re-run may replace; monitoring views may show several statuses; "all" is
  never the fallback for destructive or costly work.
- **Files:** `starters/electron/AGENTS.md`, three skills. **Other uses:** importers, sync, editors, batch tools.
- **Complexity:** low. **Compatibility:** new apps only.
- **Testing:** `npm test`; one `new-app` run. Effect on agent behaviour is only shown by the next real app.
- **Acceptance:** each clause can be marked met or not met in a review.
- **Benefit (estimate):** about one rework round.

### PU-11 Risk-based verification
- **Classification:** agent instructions (testing).
- **Evidence (measured):** 2,443 pictures, 212 image reads, 23 reviewers; reviewers repeated each other.
- **Existing:** "Checking a screen" table (no budget). The starter says "Every test and review still runs in full".
- **Change:**
  - Flexible budgets for pictures an agent opens or captures (automated `review` measuring is free): logic 0-2, minor UI
    2-4, workflow 4-8, major feature 6-12, major layout 12-20, release 20-30. Exceed with a stated reason.
  - One agent looks at pictures; implementers run targeted tests and read the report. A re-review reads changed pictures.
  - Second theme only when colour or state styling changed; another size only when responsive behaviour changed.
  - Extra code review and fix re-check where the diff writes or deletes data, adds IPC or runs background jobs.
  - Package checks when `electron/`, packaging or dependencies changed, and before "done".
  - Catalog `AGENTS.md`: a change to a shared item, token or theme still gets the full preview sweep and `test:browser`.
  - No existing test is removed or weakened.
- **Files:** starter `AGENTS.md`, `docs/agent-workflow.md`, `app-review`, `usability-review`, `app-build/all.md`; root `AGENTS.md`.
- **Complexity:** low. **Compatibility:** new apps; no step added to `/app-build --all`.
- **Testing:** `npm test`. **Acceptance:** the final report states pictures looked at, views and why a budget was exceeded.
- **Benefit (estimate):** up to half the image reads.

### PU-12 `review.mjs`: views and changed pictures
- **Classification:** testing infrastructure.
- **Evidence (measured):** three near-copies of `screens.json`; `--only` used in 3 of 29 runs.
- **Existing:** `--only`, `--screens`, per-picture new/changed/same.
- **Change:** `--views` (ids or `WxH:theme`); list the new and changed files; `--baseline <folder>` (never written to);
  mark partial runs in the report (today `--only` overwrites it with the subset); name the flags in the starter's commands.
- **Files:** `starters/electron/scripts/review.mjs`, its test, starter `AGENTS.md`.
- **Other uses:** every app. **Complexity:** low. **Compatibility:** default unchanged; existing apps copy the script.
- **Testing:** extend `tests/browser/review.test.ts`.
- **Acceptance:** any size or theme without copying files; an unchanged rerun lists nothing.
- **Benefit (estimate):** fewer pictures read.

## 4. Medium priority

### PU-23 Updating starter files in existing apps (do first in the guidance wave)
- **Classification:** documentation. **Evidence:** only registry items have an update route.
- **Change:** "Update workflow files" in `docs/ai-integration.md` (safe to replace, merge by hand, never copy) with a
  pointer in the starter README. No tooling.
- **Other uses:** every existing app. **Complexity:** low. **Compatibility:** none.
- **Testing and acceptance:** following the text brings the new `review.mjs` into an existing app.
- **Benefit:** lets PU-01 and 09 to 13 reach existing apps.

### PU-19 Search words and synonyms
- **Classification:** discovery. **Evidence:** verified queries: "three dot more actions" finds only `confirm-dialog`,
  "api key field" and "tri-state checkbox" miss.
- **Change:** keywords on `filter-bar`, `menu-actions`, `inspector-panel` ("save bar", with a footer example),
  `page-header`, `settings-section`; scenarios on `input-group`, `checkbox`. Synonyms: drop `quick → command`, add
  diff/compare, kebab/ellipsis, secret, sticky. This also covers PU-26 (secret field: no component) and the detail-header need.
- **Files:** `meta.json` files, `primitives.json`, `scripts/ui.mjs` and the starter's copy.
- **Other uses:** every app. **Complexity:** low. **Compatibility:** keywords reach all apps; synonyms need a CLI reinstall.
- **Testing:** a new held-out query set; minimums only rise. A simulation fixed 11 queries without lowering existing sets.
- **Acceptance:** the listed queries rank the intended item in the top three. **Benefit (estimate):** fewer missed items.

### PU-15, 16, 17, 18 Small additive extensions

| ID | Evidence (verified) and change | Acceptance and tests | Notes |
|---|---|---|---|
| PU-15 `workspace-split-01` | Percent only, untyped callback. Accept `"320px"` minimums (numbers stay percent); type `meta.isUserInteraction` | Minimums hold at 720px; example saves only user resizes | Very low. 1.1.0. Define the stacked case. Starter refresh |
| PU-16 `status-bar`, `task-progress` | Text items only; errors truncated. Add `endContent`; wrap errors; popover example | No absolute positioning; bar height and Tab order | Low. 1.1.0. Starter refresh. The "Clear finished" Tab report is refuted by source |
| PU-17 `status-indicator` | Every row is a live region; dot can shrink (C3). Add `live` (default true), `icon`, `shrink-0` | 100 rows with `live={false}` create no live region | Low. 1.1.0 |
| PU-18 `filter-bar` | Width follows viewport, chips do not wrap. Container queries, wrapping; check the likely double clear button | Nothing clips at 220px; `data-view-01` wide is unchanged | Medium, highest regression risk. 1.2.0 |

- **Existing:** each extends the item named. **Other uses:** mail, files, logs, import, sync, any list pane.
- **Files:** each item's folder and story. **Compatibility:** additive; wrapped errors and chips can change height.
- **Benefit (estimate):** about 30 to 50 app lines and overrides less per use.

### PU-08 New component: change-review table (needs D4)
- **Classification:** new composite, `experimental`.
- **Evidence:** app built 302 lines. Verified: `metric-comparison` is numeric only; `editable-table` edits rows.
- **Change:** controlled and generic: rows `{id, label, current, proposed, state, apply, note?, editable?}`,
  `onApplyChange`, `onApplyAll`, `onEdit`, `onRestore`, `readOnly`, empty state, narrow stacked layout. Typed text survives
  new data; state is icon plus word. **Left out of v1:** mixed current/proposed values, "changed only", grouping, locks.
- **Files:** `src/registry/components/change-review/`, story, tests. **Depends on:** PU-03.
- **Other uses:** import and sync conflicts, profile diffs, bulk edit, suggested edits.
- **Complexity:** medium to high; the largest maintenance cost here. **Compatibility:** new.
- **Testing:** typing during new data, mixed, read-only, keyboard, narrow, both themes and densities.
- **Acceptance:** a profile-import example works with typed props only.
- **Benefit (estimate):** 250 to 300 app lines per use. Reuse is plausible but shown by one app.

### PU-14 New component: image choice (needs D4)
- **Classification:** new composite, `experimental`.
- **Evidence:** app wrote its own roving focus and needed fixes. **Existing:** `radio-group`, `avatar`, `skeleton`.
- **Change:** `ImageChoice` on `radio-group`; required `alt`; loading, broken and empty states. No before/after component.
- **Files:** `src/registry/components/image-choice/`, story, tests.
- **Other uses:** avatar, logo, cover, template and theme pickers. **Complexity:** low to medium. **Compatibility:** new.
- **Testing:** keyboard in a grid, both themes. **Acceptance:** one Tab stop; selection distinct from focus.
- **Benefit (estimate):** about 100 app lines per use.

### PU-20 (part) Assertions and hover/focus steps in `review.mjs`
- **Classification:** testing infrastructure. **Evidence (measured):** 68 commands with agents' own capture scripts.
- **Change:** `"inView": [text]` assertion; `hover` and `focus` steps. **Existing:** click, fill, press, see only.
- **Files:** `review.mjs`, test. **Other uses:** every app. **Complexity:** medium.
- **Compatibility:** old scripts reject the new verbs. **Testing:** a passing and a failing fixture each.
- **Acceptance:** a Save pushed below 720x480 fails; a focus tooltip can be pictured. **Benefit (estimate):** fewer one-off scripts.

### PU-21, PU-22 Short guidance lines
- **Classification:** agent instructions. **Evidence:** fixtures unlike real data hid defects; `PLAN.md` doubled to 21.9k
  bytes (measured).
- **Change:** "A fixed defect gets a test that fails without the fix, or say why not. Fakes copy the real shape, never real
  data." In `app-build`: compress a finished round to about 5 lines. In the starter: search for the pieces of each screen,
  dialog and background job.
- **Existing:** the plan template already says replace, do not append. **Files:** starter `AGENTS.md`, `PLAN.md`, skills.
- **Complexity:** very low. **Compatibility:** new apps. **Testing:** `npm test`.
- **Acceptance:** each fix has a test or reason; a multi-round plan stays under about 10k. **Benefit (estimate):** about 2.5k
  tokens per agent that reads the plan.

### Found by the reviews, not in the report

| ID | Finding and change | Priority, acceptance |
|---|---|---|
| N-1 `data-table` | When the host filters `data`, its stored selection is not updated, so hidden rows can stay in scope (from source; reproduce first). Fix only if reproduced, without breaking `onSelectionChange` | Medium. A browser test shows the host's selection matches what it can act on. 1.2.0; file shared with no other task |
| N-2 `master-detail` | Untested promises: cut or back the loading/error sentence (D5); assert that a newly opened item starts at its top | Medium. Every behaviour line has a test |

## 5. Deferred and rejected

**Low, not included unless you ask (D6):** PU-24 `menu-actions` `disabled` (additive, very small); PU-27 "search one file for
one prop" fallback (revisit after PU-06); weak-match label and shorter miss output in search (both need a CLI reinstall).

| Item | Decision and reason |
|---|---|
| PU-25 `size` on `confirm-dialog`, `error-panel` | Defer: one owner's 36px preference, API growth on approved items |
| PU-26 secret-field component | Reject the component; keywords are in PU-19 |
| PU-12 `known` findings | Reject: keyed by check name it would hide future defects |
| PU-20 other checks | Button heights: reject (noisy). Primary count, focus on `body`: defer |
| `ImageBeforeAfter`; `limits` metadata field | Reject: weak reuse; drifts |
| "Named actions use one size" rule | Reject: catalog items deliberately use `sm` for named actions |
| New patterns (staged saving, current/proposed); `master-detail` lines for ticks and scope | Defer until a second app shows them |
| DF-2 `popover` anchor; DF-3 warning text colour; DF-4 `page-header` media slot | Defer: ownership cost; a token decision of yours; one use |
| Toolbar-action, status-filter, sticky-area, pending-changes, overflow, password components; contextual empty states | Reject: existing items cover them |
| Selection hook, state-driven action button, job manager, new button variants, 36px default, new templates | Reject: app logic or redundant |
| Backlog C1, C2, C4 | Out of scope (not from this feedback). C3 is in PU-17 |

## 6. Roadmap (after approval)

One owner per shared file. Only the coordinator runs the registry build, `dev`, the starter refresh and full suites.

| Wave | Parallel workers |
|---|---|
| 1 Defects | A: PU-02, 03, 05, then 06 (`build-registry.ts`, `primitives.json`) · B: PU-01 (starter `electron/`, `task-focused`) · C: PU-07 |
| 2 Toolbar and guidance | A: PU-04 · B: PU-23, 09, 10, 11, 13, 21, 22 (all starter instructions) · C: PU-12, then 20 (`review.mjs`) |
| 3 Extensions | one worker each: PU-15, 16, 17, 18, N-1, N-2 |
| 4 New items | PU-08, PU-14 (stories integrated one after the other) |
| 5 Discovery and finish | PU-19, then starter refresh, records, independent reviews, final checks |

**Verification for this work:** targeted tests per task; then once at the end `lint`, `test`, `build`, `test:browser`,
`test:install` (never the last two together). One agent takes the pictures, planned **12 to 20**, only of affected items.
Existing apps: nothing breaks by itself; reinstalls are needed as noted per item.

**Records:** versions in `meta.json`; decisions in `docs/issues/component-improvements.md`; the feedback report moves to
`docs/issues/music-tagger-feedback.md`. The catalog has no changelog and no root `PLAN.md`; neither is added.
The uncommitted change in `src/catalog/registry-index.generated.json` is the audio-player's "added" date; it was there
before this work and belongs with the next registry commit.
