# personal-ui feedback from building Music Tagger

Retrospective of one Electron + React app built on personal-ui (app 0.1.0 to 0.4.0), written to be used inside the personal-ui
repository without access to the app. Nothing here is implemented or approved by being written down.

- **Reviewed:** app commit `5b8b46a`; catalog commit `dc3df73` (with one pre-existing uncommitted generated file).
- **Method:** source, docs, Git history, existing pictures and build-session logs (totals only). No builds, tests or new
  screenshots. Six review agents: components, patterns, UX guidance, discovery, testing, catalog compatibility.
- **Paths:** `app/` is Music Tagger, everything else is relative to the personal-ui root. "Starter" is `starters/electron/`.
- **Numbers:** "measured" was counted from files or logs; "estimate" was not. Token estimates are characters/4 or
  pixels/750, not billed usage. No saving in this report has been measured.

## 1. Executive summary

**personal-ui supported the app well.** Agents searched before building, installed 50 manifest entries (21 registry and setup
items, 29 primitives), added no UI library and no hex or oklch colours, and no component was clearly rebuilt without reason.
Registry and shadcn files are 4,500 of 10,576 renderer lines (43%, measured by `ui report`; it counts unused files too).

**What needed app-level work:** a close guard for unsaved changes, a current/proposed review table, an image picker, a save
area, and small overrides of `button`, `checkbox`, `app-toolbar` and `filter-bar`.

**Main lessons**

1. A few confirmed defects forced workarounds. Fix these first.
2. `ui info` says nothing about primitive variants or sizes, and agents read source instead (measured: 44 shell commands
   printed item source, about 107k tokens, estimate and upper bound).
3. Most rework was in areas no guidance covers: what an action applies to, late background results versus user choices, and
   staged saving.
4. Independent review found data-loss defects behind a passing test suite. Keep it, but send one reviewer to the pictures.
5. **Where a fix lands decides who gets it** (next table).

| Channel | Contents | New apps | Existing apps |
| --- | --- | --- | --- |
| A. Served registry data | metadata, `search`/`info` text, patterns | yes | yes, immediately |
| B. Installed files | components, layouts, theme, `ui.mjs`, customised primitives | yes | only by `install --overwrite`; nothing notifies |
| C. Starter files | `AGENTS.md`, `.claude/` skills and agents, `docs/agent-workflow.md`, `scripts/review.mjs`, `electron/*` | yes | **never** (no update path) |
| D. Catalog docs | `docs/design/system.md`, `patterns.md` | no | no (app agents do not read them) |

**Recommended order:** defects (PU-01 to PU-07), then starter guidance and testing (PU-09 to PU-13), then small additive
extensions, then the two new components.

## 2. Development retrospective

| Stage | What happened | Kind |
| --- | --- | --- |
| 0.1.0 first build | Files and tags, online matching, workspace, playback, close guard, on `workspace-split-01` and catalog items. One selection, unscoped "Match" button. | Visual foundation |
| 0.1.x | Fixes found against live services: retries, an invalid API parameter, choosing between matches. | App bugs |
| 0.2.0 | Cover art proposed on match, wider settings. | New requirement |
| Rounds 2 to 4 (0.3.0) | Manual matching by default, one status per row, one matching action per item, pinned save area, larger buttons, side-by-side artwork. | Usability refinement |
| Round 5 (0.4.0) | Action scope written on the button (ticked, else open, else all), Escape clears, late-reply races fixed. | Behaviour refinement |

| Category | Examples | Catalog's fault? |
| --- | --- | --- |
| 1. Catalog problem | `data-disabled` not styled; indeterminate checkbox draws a tick; toolbar has no single Tab stop; no close guard; `info` empty for primitives | yes |
| 2. Agent use of the catalog | two filled primaries on one screen; workaround applied in one place and missed in another; focus lost after delete although `master-detail` covers it; toasts for outcomes that should stay in place | no |
| 3. App usability decision | 36px actions; "More filters" contents; status wording; default list width | no |
| 4. App functionality or bug | insecure-URL artwork dropped; folder grouping used the wrong folder; match races | no (the general rule behind the races is PU-09) |
| 5. Found through real use | manual instead of automatic matching; open item versus ticked set; cover art proposals | no (guidance can ask earlier) |

The original specification asked for automatic matching; changing it to manual was a new requirement, not a failure.

## 3. Successful catalog usage (leave unchanged)

`empty-state` (first run, no matches, nothing open), `inline-message`, `confirm-dialog` (three destructive or undo
confirmations), `filter-bar` chips with counts, `key-value-list`, `menu-actions`, `highlighted-text`, `settings-section` with
`field`, `segmented-control`, `select` and `switch`, `workspace-split-01` keyboard and scroll behaviour, `task-progress`
statuses/cancel/retry, `collapsible`, `dialog`, `context-menu`, `command-palette` (except short windows), and the experimental
hint in search (it correctly surfaced `audio-player`). `ui` search and info are cheap (13 commands running only `ui.mjs`
returned about 95k characters; measured).

## 4. Component and pattern proposals

Priority: **High** (shown need, clear gain, reasonable cost), **Medium** (promising), **Low** (small or little evidence).
Deferred and rejected items are listed after the proposals.

Every registry change also needs, per the catalog's own rules: a version bump, previews in both themes and densities,
`npm run lint`, `npm test`, `npm run build`, browser and install tests where behaviour or files change, and a starter refresh
where the starter carries the item. "Testing" below lists only what is extra.

### PU-01 Close guard for unsaved work

- **Priority / type:** High / component enhancement (starter plumbing)
- **Problem:** `task-focused` promises to ask before losing work when the window closes; the starter cannot do it.
- **Evidence:** no close hook in `electron/main/window.ts`, no `beforeunload` or `will-prevent-unload` in the starter. The app
  added a `confirmClose` option, a count held in main, an IPC channel `setPendingCount`, and a separate browser branch.
- **Existing:** `confirm-dialog` (renderer only), `desktop-adapter`.
- **Proposal:** no new IPC or adapter member. Renderer registers `beforeunload` while something is pending; main confirms.
  ```ts
  // renderer
  useEffect(() => {
    if (!pending) return
    const stop = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", stop)
    return () => window.removeEventListener("beforeunload", stop)
  }, [pending])
  // main (window.ts)
  win.webContents.on("will-prevent-unload", (e) => {
    const choice = dialog.showMessageBoxSync(win, { type: "warning", message: "Discard unsaved changes?",
      buttons: ["Cancel", "Discard and close"], defaultId: 0, cancelId: 0 })
    if (choice === 1) e.preventDefault() // preventDefault here means: leave anyway
  })
  ```
- **Source:** `electron/main/window.ts`; `app/electron/main/{window,index}.ts` (`confirmClose`), `app/src/features/workspace/workspace.tsx`.
- **Other uses:** any editor, form, importer or batch tool.
- **Development saving:** one IPC channel, handler and tests per app (estimate 30 to 60 minutes of agent work).
- **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** no API change; existing apps copy it by hand (channel C).
- **Accessibility:** native dialog, Cancel as default.
- **Testing:** e2e close with and without pending work. Reload and quit coverage is expected but **not verified**.
- **Maintenance:** low. A count in the message would need an optional adapter member later.
- **Accept when:** a starter app gets the prompt by adding the effect, with nothing pending it closes silently.

### PU-02 `button`: focusable-disabled must look disabled

- **Priority / type:** High / component enhancement (defect)
- **Problem:** with `focusableWhenDisabled` the button gets `data-disabled`, not `disabled`; only `disabled:` is styled.
- **Evidence:** `src/components/ui/button.tsx`; the app patched two buttons and missed a third ("Test key").
- **Existing:** `button`.
- **Proposal:** add `data-disabled:opacity-50` to the base class. Avoid `pointer-events-none` so explanatory tooltips work.
  Also make the `app-toolbar` arrow-key query skip `[data-disabled]`.
- **Source:** `src/components/ui/button.tsx`; `app/src/features/workspace/{save-bar,detail-header}.tsx`.
- **Other uses:** any "Save" or "Test" button that must keep focus while busy.
- **Development saving:** removes a per-app patch (estimate, small). **Token saving:** not measured.
- **Complexity:** **medium**, despite a one-line edit: `button` is an unmodified shadcn file that apps get from upstream.
  Changing it makes it catalog-owned (owner entry, `customized`, delivered item, THIRD_PARTY and contributing rows, a
  dependency of most items). Batch with PU-03.
- **Compatibility:** existing apps will see a conflict on the next install touching `button` and need `--overwrite`.
- **Accessibility:** keeps focus and shows state. Contrast at 50% opacity not measured.
- **Testing:** browser test of the disabled look, both themes. **Maintenance:** permanent ownership of the file.
- **Accept when:** disabled and focusable-disabled look the same and the app classes can be deleted.

### PU-03 `checkbox`: a real mixed mark

- **Priority / type:** High / component enhancement (defect)
- **Problem:** `indeterminate` shows the tick icon, so "some" reads as "all". Confirmed from source, not rendered here.
- **Evidence:** the indicator is always `CheckIcon`; the app overlaid a dash in its file list and forgot it in its comparison
  table. `data-table`'s select-all header passes `indeterminate`.
- **Existing:** `checkbox`, `data-table`.
- **Proposal:** render a minus icon under `data-indeterminate`, with the checked fill. No API change.
- **Source:** `src/components/ui/checkbox.tsx`; `app/src/features/workspace/file-list.tsx` (`GroupCheckbox`),
  `app/src/features/metadata/comparison-table.tsx`.
- **Other uses:** grouped lists, select-all, batch editing.
- **Development saving:** about 20 lines per use (estimate). **Token saving:** not measured.
- **Complexity:** medium (same ownership change as PU-02). **Compatibility:** `data-table` headers change look.
- **Accessibility:** state by shape, not colour; confirm `aria-checked="mixed"`.
- **Testing:** browser test for all three states. **Maintenance:** owned file.
- **Accept when:** unchecked, mixed and checked are distinct in both themes without colour.

### PU-04 `app-toolbar`: one Tab stop, centred separator, action size

- **Priority / type:** High for Tab stop and separator, Medium for size / component enhancement
- **Problem:** the doc comment promises one Tab stop but no `tabIndex` is managed; vertical separators sit top-aligned;
  actions have a fixed small height.
- **Evidence:** `app-toolbar.tsx`; no browser test mentions the toolbar; the app has 7 selector overrides into its internals;
  `workspace-frame-01` already patches the separator with `self-center`.
- **Existing:** `app-toolbar`.
- **Proposal:** roving tabindex; `self-center` on the separator; `size?: "sm" | "default" | "lg"` with today's default.
- **Source:** `src/registry/components/app-toolbar/app-toolbar.tsx`; `app/src/features/workspace/workspace.tsx` (`TOOLBAR`).
- **Other uses:** every desktop app; also `workspace-frame-01`, `desktop-01`.
- **Development saving:** removes the override block (estimate). **Token saving:** the file was among the most often printed
  sources (8 commands, measured); saving not measured.
- **Complexity:** low to medium. **Compatibility:** Tab order changes; release as 1.1.0 with a note. Content in `end` keeps
  its own Tab stops.
- **Accessibility:** arrows move, disabled actions skipped. **Testing:** first browser test for the item.
- **Maintenance:** low. **Accept when:** Tab enters once, and the app needs no internal selectors.

### PU-05 Command palette fits a 480px-high window

- **Priority / type:** High (cheap) / component enhancement (defect)
- **Problem:** dialog and suggestion list are cut off at 720x480, the starter's own minimum size.
- **Evidence:** app `review` results in every round, both themes. Cause by arithmetic (estimate): top offset 1/3 plus a
  `max-h-72` list plus the input exceeds 480px.
- **Existing:** `command-palette`, `command` (already a customised file, so cheap to change).
- **Proposal:** cap the list by viewport height or reduce the top offset on short windows.
- **Source:** `src/components/ui/command.tsx`.
- **Other uses:** every desktop app.
- **Development saving:** removes a finding every review round had to recognise again. **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** layout only; existing apps need `--overwrite`.
- **Accessibility:** all options reachable and visible. **Testing:** browser test at 720x480.
- **Maintenance:** low. **Accept when:** `review` at 720x480 reports no palette finding.

### PU-06 `ui info` describes primitives

- **Priority / type:** High / component discovery
- **Problem:** `info button` prints "API: Button, buttonVariants": no variants, sizes or key props, even with `--full`.
  Agents cannot follow "do not read item source".
- **Evidence:** `propsFor` in `scripts/build-registry.ts` reads only exported `<Name>Props`. Logs: 44 commands printed about
  428k characters of item source (measured, upper bound), most often `button`, `app-toolbar`, `filter-bar`, `dropdown-menu`.
  `info` also lists a "loading" state for `button`, which has no such prop.
- **Existing:** `ui info`, primitive metadata in `build-registry.ts`.
- **Proposal:** extract `cva` variants automatically; allow short `props` notes. Example output:
  ```
  Button  variant: default|outline|secondary|ghost|destructive|link
          size: default(32px)|xs(24)|sm(28)|lg(36)|icon|icon-xs|icon-sm|icon-lg
          extra: focusableWhenDisabled
  ```
- **Source:** `scripts/build-registry.ts` (`propsFor`, primitive block).
- **Other uses:** every app. **Development saving:** fewer detours (estimate).
- **Token saving:** up to about 100k tokens on a build of this size (**estimate**, upper bound).
- **Complexity:** low to medium. **Compatibility:** additive; reaches all apps at once (channel A).
- **Accessibility:** state target sizes. **Testing:** unit test that every `cva` key appears.
- **Maintenance:** generated; note that an app's upstream copy may differ.
- **Accept when:** `info` for `button`, `checkbox`, `dropdown-menu`, `input-group` answers in under about 1,200 characters each.

### PU-07 `audio-player`: fix `onPlayingChange` before approval

- **Priority / type:** High within its approval / component enhancement (experimental item)
- **Problem:** playback reset by a source or `suspended` change, `onError` or a rejected `play()` does not call the callback,
  so the host believes audio is still playing.
- **Evidence:** those paths call `setPlaying` instead of `setPlayingState` in `audio-player.tsx`. The app kept its own player.
- **Existing:** `audio-player` 0.1.0 (experimental).
- **Proposal:** route every state change through `setPlayingState`; later add `size?`, container-based volume hiding and a
  spoken seek value ("1:05 of 3:04").
- **Source:** `src/registry/components/audio-player/audio-player.tsx`; `app/src/features/player/player.tsx`.
- **Other uses:** voice notes, sample preview, review tools.
- **Development saving:** avoids a bug per adopting app. **Token saving:** none expected.
- **Complexity:** low. **Compatibility:** experimental, so cheapest now.
- **Accessibility:** seek value text (not checked with a screen reader). **Testing:** browser test per reset path.
- **Maintenance:** low. **Accept when:** the host's flag is never stale; then the owner reviews for approval.

### PU-08 New item: change-review table (current / proposed / apply)

- **Priority / type:** Medium / new component. The owner already approved adding it; it is the largest item.
- **Problem:** no item reviews proposed changes before writing them.
- **Evidence:** the app built a 302-line table. Searches for comparison wording return nothing or `metric-comparison`
  (experimental, numeric baseline; correctly not used).
- **Existing:** `table`, `checkbox`, `input-group`, `metric-comparison`, `key-value-editor`, `editable-table`: none covers it.
- **Proposal:** generic and controlled; no domain sources, locks or grouping in version 1.
  ```ts
  type ChangeRow = { id: string; label: string; current: string; proposed: string
    state: "unchanged" | "new" | "changed" | "removed"; apply: boolean | "mixed"
    note?: string; editable?: boolean; currentMixed?: boolean; proposedMixed?: boolean }
  <ChangeReview rows onApplyChange={(id, on) => {}} onApplyAll={(on) => {}} onEdit onRestore readOnly changedOnly />
  ```
  Rules: unchanged rows carry no label; state is icon plus word; unchanged values quieter but readable; typed text is held
  locally so arriving data never overwrites it (commit on blur or Enter, Escape drops); header "N changes · M selected" with
  a "Changed only" switch; a narrow layout with stacked rows.
- **Source:** `app/src/features/metadata/{comparison-table.tsx,view.ts}` (`ComparisonTable`, `StateLabel`, `ProposedInput`,
  `buildDisplayRows`, `changeCounts`).
- **Other uses:** import and sync conflicts, settings or profile diffs, bulk edit, AI-suggested edits, CSV mapping.
- **Development saving:** 250 to 300 lines and one or two fix rounds per such app (estimate). **Token saving:** not measured.
- **Complexity:** medium to high. **Compatibility:** new, experimental; no effect on existing apps.
- **Accessibility:** real table; checkbox "Apply <field>"; input "<field>, proposed value"; no colour-only state.
- **Testing:** typing survives new data, mixed, read-only, keyboard, narrow window. **Maintenance:** medium.
- **Accept when:** a non-music example (profile import) works with typed props only, both themes and densities.

### PU-09 Guidance: background work must not overwrite newer choices

- **Priority / type:** High / agent instructions
- **Problem:** nothing covers late, batch or out-of-order results.
- **Evidence:** three rounds fixed this class (app bugs, one general rule): a finishing job dropped new ticks; a batch match
  replaced a hand choice; a cover arriving during a save was lost; a final reply overtook its progress events.
- **Existing:** `task-progress`, `desktop-adapter`; no rule.
- **Proposal:** a checklist in the `app-plan` and `app-review` skills plus one `AGENTS.md` line (5.1). No hook or item.
  ```
  claim synchronously (a ref): free = ids not held; hold(free)
  onResult(op, r): if item.op != op or job(op) is gone -> ignore     // a hand choice clears item.op
  apply(r): keep typed values, unticked rows, manual picks; an empty result never erases an earlier one
  finish(reply): apply results not yet seen (the reply may arrive before progress events)
  write: start = draft; await write(start); pending = diff(draft, start)
  ```
- **Source:** `app/src/features/workspace/match-actions.ts` (`createClaims`, `unreceived`, `replaceable`), `reducer.ts`.
- **Other uses:** importers, sync, scanners, AI or summarise tools.
- **Development saving:** avoids a correction pass (estimate). **Token saving:** not measured.
- **Complexity:** low (text). **Compatibility:** new apps only (channel C).
- **Accessibility:** announce job start and end, not each tick.
- **Testing:** advise "manual choice, then late result" and "reply before progress". **Maintenance:** low.
- **Accept when:** an app with async suggestions is asked for both tests at review.

### PU-10 Guidance: action scope and staged saving

- **Priority / type:** High / agent instructions
- **Problem:** buttons did not say what they would act on; open and ticked items interacted unpredictably; what is pending
  and what Save does took several rounds.
- **Evidence:** context-menu search and Delete acted on other items; ticks lost when a filter hid a row; the match scope
  ignored the open item; saved-over suggestions returned ticked.
- **Existing:** `master-detail` marks the open item only; nothing on ticks, scope or multi-item staged edits.
- **Proposal:** wording in 5.1 and 5.2.
  ```
  scope = ticked.length ? ticked : open ? [open] : (allowAll ? all : [])     // empty -> disabled
  label and action come from the same function (toolbar, menu and palette reuse it)
  rowMenu(row) = ticked.has(row) ? ticked : [row]
  saveIds = shown.length ? shown.filter(isPending) : all.filter(isPending)
  ```
- **Source:** `app/src/features/workspace/{selection,match-actions,save-scope,reducer}.ts` (`subjectIds`, `matchAction`,
  `primarySaveIds`, `pendingOf`), `save-bar.tsx`, `grouping.ts` (`menuTarget`).
- **Other uses:** file, photo, mail, record and config editors.
- **Development saving:** about one rework round (estimate). **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** new apps only. Becomes `master-detail` behaviour lines only when a second app
  needs ticks (each line needs a browser test and a richer example).
- **Accessibility:** count in the button's name; row checkbox "Select <name>"; save result in a live region.
- **Testing:** advise: menu on an unticked row, filter hiding a ticked row, partial save failure, edit during save.
- **Maintenance:** low.
- **Accept when:** every batch button names its scope and a review can tick each saving clause.

### PU-11 Risk-based verification policy

- **Priority / type:** High / agent instructions (testing)
- **Problem:** capture, reading and reviewer count are unmanaged; reviewers repeat each other.
- **Evidence (measured):** 2,443 pictures (287 MB, 1,819 unique; 496 are copied "before" sets); 212 image reads, only about
  49 from the roughly 1,200 pictures of the full runs; 23 reviewers used 382k output tokens. One narrow-window truncation was
  reported by three reviewers.
- **Existing:** "Checking a screen" in the starter's `docs/agent-workflow.md`; `app-review`, `usability-review` skills.
- **Proposal:** section 7.
- **Source:** `starters/electron/.claude/skills/{app-review,usability-review}`, `app-build/all.md`, `docs/agent-workflow.md`.
- **Other uses:** every app.
- **Development saving:** one or two fewer reviewers per round (estimate).
- **Token saving:** per reviewer about 16k output and 1.6M input including cache reads (**measured** average here; the saving
  itself is an estimate). Image reads: up to half (estimate).
- **Complexity:** low. **Compatibility:** new apps only; must keep the `/app-build --all` flow.
- **Accessibility:** keep a keyboard and accessibility-tree pass for new controls and focus flows.
- **Testing:** none. **Maintenance:** low.
- **Accept when:** the report states pictures read, reviewers used and why a budget was exceeded.

### PU-12 `review.mjs`: views on the command line and a baseline

- **Priority / type:** High / testing infrastructure
- **Problem:** changing sizes or themes needs a copy of the screens file; "changed since last time" is not usable.
- **Evidence:** three near-copies of `screens.json`; each round wrote to a new output folder so everything counted as new,
  though 27/248 and 37/248 pictures were visually unchanged in two rounds; `--only` used 3 of 29 runs (measured).
- **Existing:** `--only`, `--screens`, per-picture `new|changed|same` classification.
- **Proposal:** (additive)
  ```
  pnpm run review --only saved,save-failed --views small-dark
  pnpm run review --views 1920x1080:light,720x480:dark
  pnpm run review --baseline <folder>     # writes and lists only changed pictures
  "known": {"cut off": "catalog: command-palette"}   // still listed, marked as known
  ```
  Name `--only` and `--views` in the starter's `AGENTS.md` commands.
- **Source:** `starters/electron/scripts/review.mjs`.
- **Other uses:** every app.
- **Development saving:** no file copies; faster re-review (estimate). **Token saving:** fewer pictures read (estimate).
- **Complexity:** low. **Compatibility:** default behaviour unchanged; existing apps copy the script.
- **Accessibility:** none. **Testing:** extend `tests/browser/review.test.ts`.
- **Maintenance:** low; `known` entries can hide regressions, so keep printing them.
- **Accept when:** a rerun without UI changes lists no picture to read and any view needs no file edit.

### PU-13 Guidance: one status, one primary, say each fact once

- **Priority / type:** Medium / agent instructions
- **Problem:** repeated counts and messages, two states per row, two filled primaries, competing buttons.
- **Evidence:** early screens showed the file count four ways and "Unchanged" on 12 fields; a row showed "Pending" and
  "Strong match"; a save button and a choose-match button were both filled. "One primary" and "a badge needs a reason"
  already exist, so part of this is agent use.
- **Existing:** starter `AGENTS.md`; `patterns.md`; `status-indicator`, `filter-bar`, `menu-actions`.
- **Proposal:** skill checklist lines and short `AGENTS.md` lines (5.3, 5.4).
  ```
  status = first of [error, running, needs decision, unsaved, saved], else base state
  primary = busy ? "…ing" (disabled, focusable) : the next step for this state
  overflow = everything else that applies
  ```
- **Source:** `app/src/features/workspace/{row-status,track-action,status}.ts`.
- **Other uses:** job queues, inboxes, sync and deploy screens.
- **Development saving:** part of a simplification round (estimate). **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** new apps only.
- **Accessibility:** status is icon plus word; errors never only in a menu or closed section.
- **Testing:** review checklist; a measured check is PU-20. **Maintenance:** low.
- **Accept when:** `usability-review` answers these per screen.

### PU-14 New item: image choice

- **Priority / type:** Medium / new component (owner approved adding it)
- **Problem:** no item picks one image among candidates; the hand-built one needed fixes to radio keys and focus cue.
- **Evidence:** app wrote its own roving focus; the catalog has `radio-group` and `avatar` only.
- **Existing:** `radio-group` (arrow keys), `skeleton`, `empty-state`.
- **Proposal:** built on `radio-group`; fetching, fallback wording and dialog stay in the host.
  ```tsx
  <ImageChoice groups={[{ title, items: [{ id, src, alt, label, meta }] }]} value={id} onValueChange={setId} />
  <ImageBeforeAfter current={a} proposed={b} state="replace" />   // optional, only if small
  ```
  Document a "change pending" corner mark (icon, not colour) as an example.
- **Source:** `app/src/features/artwork/{artwork-dialog,artwork-compare,artwork-thumb}.tsx`, `choice.ts` (`rovingIndex`).
- **Other uses:** avatar, logo, cover, thumbnail, template or theme pickers.
- **Development saving:** about 100 lines and keyboard debugging (estimate). **Token saving:** not measured.
- **Complexity:** low to medium. **Compatibility:** new, experimental.
- **Accessibility:** one Tab stop; selection (ring and word) distinct from focus outline; alt text required.
- **Testing:** keyboard browser test, both themes. **Maintenance:** medium.
- **Accept when:** arrows move and select, and focus and selection are distinguishable.

### PU-15 `workspace-split-01`: pixel minimums and user-resize flag

- **Priority / type:** Medium / component enhancement
- **Problem:** minimums are percentages only, and the layout callback's second argument is untyped.
- **Evidence:** the app converted pixels to percent on window resize and cast `meta.isUserInteraction`. The installed
  `react-resizable-panels` (4.27.6) already accepts pixels.
- **Existing:** `workspace-split-01`.
- **Proposal:**
  ```ts
  minPrimarySize?: number | `${number}px`      // number stays percent
  onLayoutChanged?: (layout, meta: { isUserInteraction: boolean }) => void
  ```
  Show in the example: persist only when `isUserInteraction`.
- **Source:** `workspace-split.tsx`; `app/src/features/workspace/{split-layout,workspace-layout}`.
- **Other uses:** mail, files, logs, editors.
- **Development saving:** about 25 to 40 app lines (estimate). **Token saving:** not measured.
- **Complexity:** very low. **Compatibility:** additive; refresh the starter.
- **Accessibility:** handle already keyboard operable. **Testing:** both minimums hold in a 720px window.
- **Maintenance:** low. **Accept when:** the app's conversion code can be deleted.

### PU-16 `status-bar` custom content and readable `task-progress` errors

- **Priority / type:** Medium / component enhancement
- **Problem:** `status-bar` takes text items only, so a progress control was positioned over it; long errors are truncated.
- **Evidence:** app overlays `MatchProgress` with `absolute` and repeats the last error below the task list.
- **Existing:** `status-bar`, `task-progress`, `popover`, `progress`.
- **Proposal:** `endContent?: ReactNode` on `StatusBar`; wrap errors; add an example: trigger "3 of 12 · 25%" opening a popover
  with `task-progress`, then one summary line ("5 done, 2 failed", zeros omitted) with "Retry failed".
- **Source:** `status-bar.tsx`, `task-progress.tsx`; `app/src/features/workspace/{match-progress.tsx,tasks.ts,workspace.tsx}`.
- **Other uses:** build, import, export, sync.
- **Development saving:** about 50 lines and the overlay (estimate). **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** additive; wrapped errors change row height.
- **Accessibility:** announce start and end only; slot content in Tab order. **Testing:** bar height and Tab order.
- **Maintenance:** low. **Accept when:** the example needs no absolute positioning.
- **Check by hand:** the app's checker said "Clear finished" is not reachable by Tab. The source shows a plain button, so it
  may be a checker false positive. Not verified either way.

### PU-17 `status-indicator` usable in lists

- **Priority / type:** Medium / component enhancement
- **Problem:** every instance is a `role="status"` live region (a long list makes many); no icon, so only colour and text.
- **Evidence:** source; the app wrote its own row status with 11 icon-and-word states.
- **Existing:** `status-indicator`.
- **Proposal:** `live?: boolean` (default `true`, unchanged behaviour), `icon?: ReactNode`, and the already recorded
  `shrink-0` fix for the dot (issue C3).
- **Source:** `status-indicator.tsx`; `app/src/features/workspace/file-list.tsx` (`RowStatus`, `STATUS_LOOK`).
- **Other uses:** any list with per-row state.
- **Development saving:** about 30 lines per list (estimate). **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** additive.
- **Accessibility:** `live={false}` for lists. **Testing:** no live region when false.
- **Maintenance:** low. **Accept when:** 100 rows create no live region.

### PU-18 `filter-bar` in a narrow pane

- **Priority / type:** Medium / component enhancement
- **Problem:** search width follows the viewport, not the pane; chips cannot wrap and scroll with no cue.
- **Evidence:** app overrides `[data-slot=input-group]` and `[data-slot=toggle-group]` and hand-wrote a "More filters" menu
  (about 35 lines). A possible second native clear button in the search field was **not verified**.
- **Existing:** `filter-bar` (counts and `display: "chips"` already work).
- **Proposal:** container-query widths, wrapping chips; compose "More filters" through existing children, no new prop yet.
- **Source:** `filter-bar.tsx`; `app/src/features/workspace/library-pane.tsx` (`MoreFilters`).
- **Other uses:** any list pane.
- **Development saving:** about 40 lines (estimate). **Token saving:** the file was often read (8 commands, measured).
- **Complexity:** medium. **Compatibility:** 1.2.0; wide layouts must not change (`data-view-01` uses it).
- **Accessibility:** an active hidden filter must be named on its trigger. **Testing:** browser test at 220px.
- **Maintenance:** low to medium. **Accept when:** nothing clips at 220px without app overrides.

### PU-19 Search words, synonyms and weak matches

- **Priority / type:** Medium / component discovery. See section 6 for the queries.
- **Problem:** some queries miss the right item or return look-alikes that read as matches.
- **Evidence:** section 6 (run on the current catalog).
- **Existing:** `ui search`, item metadata, `SYNONYMS` in `ui.mjs`.
- **Proposal:** add keywords; narrow synonyms (`quick -> command`); add `diff|compare|before -> comparison`; label weak
  matches; shorten the miss output. Optional `limits` (up to 3 lines) only for known limits that will not be fixed soon.
- **Source:** `scripts/ui.mjs` (`SYNONYMS`, `search`), `meta.json` files.
- **Other uses:** every app.
- **Development saving:** fewer wrong or missed picks. **Token saving:** about 300 tokens per miss (estimate).
- **Complexity:** low. **Compatibility:** keywords reach all apps; `ui.mjs` changes need a reinstall of the CLI.
- **Accessibility:** none. **Testing:** query to expected top three, with a held-out set; quality minimums may only rise.
- **Maintenance:** `limits` can drift, so prefer fixing the item. **Accept when:** section 6 queries pass.

### PU-20 `review.mjs`: hover and focus states, cheap measured checks

- **Priority / type:** Medium / testing infrastructure
- **Problem:** agents wrote their own capture scripts (68 commands, measured) and measured by eye.
- **Evidence:** a focus tooltip covering the save bar was found only by hand; button heights and focus falling to `body` were
  checked manually.
- **Existing:** `screens.json` steps, measured checks.
- **Proposal:** `hover` and `focus` steps with an option not to park the pointer. Start with four "look" checks: distinct
  action-button heights; more than one primary button; focus on `body` after a click or key step; required text visible in
  the small window (`"inView": [...]`).
- **Source:** `starters/electron/scripts/review.mjs`.
- **Other uses:** every app.
- **Development saving:** fewer one-off scripts (estimate). **Token saving:** not measured.
- **Complexity:** medium. **Compatibility:** only adds findings.
- **Accessibility:** focus check helps keyboard users. **Testing:** one passing and one failing fixture per check.
- **Maintenance:** medium; the checker already has a false positive and intermittent timeouts.
- **Accept when:** a focus tooltip can be pictured and each check has fixtures.

### PU-21 Regression tests and realistic fixtures

- **Priority / type:** Medium / agent instructions
- **Problem:** fixtures that differ from reality hid defects.
- **Evidence:** sample data used a file path where the real adapter returns a folder; tests used `https` where the live
  service returns `http`.
- **Existing:** verify step in the starter's `AGENTS.md`.
- **Proposal:** one line (5.4).
- **Source:** starter `AGENTS.md`.
- **Other uses:** every app.
- **Development saving:** fewer late defects (estimate). **Token saving:** not measured.
- **Complexity:** very low. **Compatibility:** new apps only. **Accessibility:** none.
- **Testing:** this is the testing rule. **Maintenance:** none.
- **Accept when:** each fixed defect has a test or a stated reason.

### PU-22 Keep `PLAN.md` short; search for every screen part

- **Priority / type:** Medium (length), Low (searches) / agent instructions
- **Problem:** the plan grew although its header says to replace, not append; one existing item was never searched.
- **Evidence (measured):** 11.2k to 21.9k bytes; read by 19 sessions. `async-search-dialog` was never searched (building was
  still right: it searches as you type and closes on select).
- **Existing:** `app-plan`, `app-build` skills.
- **Proposal:** at the end of a round, compress its tasks and results to about 5 lines, keeping decisions, open limitations
  and catalog gaps; briefs name the sections to read. In planning: "one search for each screen, dialog and background job".
- **Source:** starter `.claude/skills/app-build`, `app-plan`.
- **Other uses:** every app.
- **Development saving:** small. **Token saving:** about 2.5k per agent that reads the plan (estimate).
- **Complexity:** low. **Compatibility:** new apps only. **Accessibility:** none. **Testing:** none.
- **Maintenance:** low. **Accept when:** a multi-round plan stays under about 10k bytes.

### PU-23 A way to update starter files in existing apps

- **Priority / type:** Medium / documentation
- **Problem:** fixes to skills, `review.mjs` and `electron/*` never reach apps already created.
- **Evidence:** the README covers updating registry items only.
- **Existing:** "Update the design system" in the starter README.
- **Proposal:** an "Update workflow files" section: which files are safe to copy, how to compare them, which the app may have
  edited. Add tooling only if the manual route proves insufficient.
- **Source:** starter `README.md`.
- **Other uses:** every existing app.
- **Development saving:** makes PU-01, 09 to 13, 20 usable beyond new apps. **Token saving:** none.
- **Complexity:** low. **Compatibility:** none. **Accessibility:** none. **Testing:** follow the steps once.
- **Maintenance:** low. **Accept when:** an existing app can take the new `review.mjs` by following the text.

### PU-24 `menu-actions`: `disabled`

- **Priority / type:** Low / component enhancement
- **Problem:** an action that is temporarily unavailable must be hidden. **Evidence:** app hides entries conditionally.
- **Existing:** `menu-actions`. **Proposal:** `disabled?: boolean` on an action, optional `id`; no submenus.
- **Source:** `menu-actions-types.ts`. **Other uses:** any overflow menu.
- **Development saving:** small (estimate). **Token saving:** none expected.
- **Complexity:** very low. **Compatibility:** additive, 1.1.0. **Accessibility:** menu keys skip disabled.
- **Testing:** key navigation. **Maintenance:** low. **Accept when:** a disabled action is shown and cannot be run.

### PU-25 `size` on `confirm-dialog` and `error-panel`

- **Priority / type:** Low / component enhancement
- **Problem:** items fix their button heights, so an app using larger actions mixes sizes.
- **Evidence:** 36px was this owner's preference. **Existing:** both items.
- **Proposal:** optional `size`; **do not change defaults** (system control height stays 32px).
- **Source:** the two component files. **Other uses:** apps with larger targets.
- **Development saving:** small (estimate). **Token saving:** none expected.
- **Complexity:** low. **Compatibility:** additive. **Accessibility:** larger targets possible.
- **Testing:** preview. **Maintenance:** low. **Accept when:** defaults unchanged and `size="lg"` works.

### PU-26 Secret field and instant-apply settings recipes

- **Priority / type:** Low / documentation
- **Problem:** `search secret` finds nothing; Escape closed a dialog before a blur-saved key was stored.
- **Evidence:** app wrote show/hide, "Test" with a stale-answer guard, and save on unmount.
- **Existing:** `input-group` (password reveal), `settings-section`, `field`.
- **Proposal:** an `input-group` example and keywords "secret, API key, token". One rule: a field saved on blur also saves
  on unmount. No component.
- **Source:** `app/src/features/settings/settings-dialog.tsx` (`AcoustIdKey`). **Other uses:** any app with a key or token.
- **Development saving:** small (estimate). **Token saving:** not measured.
- **Complexity:** low. **Compatibility:** none. **Accessibility:** named show/hide button, status for test result.
- **Testing:** type, press Escape, reopen. **Maintenance:** low. **Accept when:** `search "api key"` finds `input-group`.

### PU-27 A sanctioned fallback for reading source

- **Priority / type:** Low, only after PU-06 / agent instructions
- **Problem:** the rule forbids reading item source and offers nothing when `info` is silent. **Evidence:** see PU-06.
- **Existing:** starter `AGENTS.md` step 3.
- **Proposal:** "If `info` does not answer, search that file for the one prop and report the gap." Same line in review briefs.
- **Source:** starter `AGENTS.md`, `.claude/agents`. **Other uses:** every app.
- **Development saving:** small. **Token saving:** narrower reads (estimate).
- **Complexity:** trivial. **Compatibility:** new apps only. **Accessibility:** none. **Testing:** none.
- **Maintenance:** none. **Accept when:** final reports name `info` gaps.

### Deferred

| ID | Item | Why wait |
| --- | --- | --- |
| DF-1 | `master-detail` behaviour lines for ticks, scope and saving | one app; PU-10 covers it as guidance |
| DF-2 | `popover`: forward `anchor` | would make another primitive catalog-owned and not remove the app workaround |
| DF-3 | Readable warning text colour in light theme | `system.md` deliberately says `warning` is not text-safe: a token design decision for the owner, not a defect |
| DF-4 | `page-header` media slot | one use; improve keywords first |
| DF-5 | "Review and save staged changes" pattern | `patterns.md` requires two apps |

### Rejected

New patterns now; a selection hook; state-driven action button, save-bar or job-manager abstractions (the logic is app
domain); a separate status filter or track list component; new button variants; a secret-input component; a 36px default;
screenshot hard caps; new starters or templates; forcing the app's search dialog onto `async-search-dialog`; contextual
empty-state changes (`empty-state` already worked).

## 5. Design and UX guidance proposals

These must go into starter files (channel C). `AGENTS.md` loads into every agent (about 2.2k tokens, estimate), so add at
most about 8 lines there and keep detail in skills. Each rule has limits; do not make this app's preferences universal.

### 5.1 Background and automatic work (PU-09)

`AGENTS.md`: "Automatic and background results are suggestions: they never replace what the user typed or chose, and an empty
result never clears an earlier one."

`app-plan` question: "What may happen by itself (on open, import, start), and what goes over the network?"

Applies where background work writes into something the user also edits. Exceptions: sync or automation apps; an explicit
re-run on one item may replace. Whether to start work automatically is a per-app decision (a weather dashboard should fetch
on open).

### 5.2 Scope and saving (PU-10)

"Where items can be ticked, the open item and the ticked items are separate. A button acting on several says which and how
many. A row's menu acts on that row, or on the ticked set if the row is in it. A hidden row is never silently in scope."

"Either apply at once or stage and save; do not mix silently. When staged: one pending count from one source; a Save that
names its scope, stays in view and is disabled with nothing to save; drafts survive switching items; what failed stays
pending with its reason; edits made while saving stay pending."

"In a staged screen, a dialog's OK stages and does not write." (Ordinary form dialogs still submit.)

Exceptions: settings and autosave apps apply at once; an explicitly labelled export may write immediately; "else all" as a
fallback scope is never used for slow, costly or destructive work.

### 5.3 Hierarchy and disclosure (PU-13)

- "Say each fact once per screen. Mark the exception, not the normal case. A list row shows one status, the most urgent."
  Exception: when comparing statuses is the task (monitoring, CI matrix), use columns.
- "Several ways to do one job become one button named for the current state, the rest in a More menu."
  Exception: two equally frequent actions may both show; toolbar, menu and palette may repeat an action.
- "Errors, warnings and open decisions stay visible; a collapsed control shows that something inside is active; anything
  marked for review can be accepted as it is."
- "Failures, partial results and anything with Undo or Retry appear where the action was, not only in a toast."
- "A screen's and a dialog's named actions use one size; `xs`/`sm` are for controls inside rows, fields and chips."
  Exception: dense tool strips.

`app-plan` layout step: "For each screen, name the one primary action per state."
`usability-review`: "Is anything shown twice? More than one status on a row? How many filled buttons?"

Already documented and not to be repeated: one primary per view, badges need a reason, confirm destructive actions, plain
language, visible focus, move focus after deleting.

### 5.4 Testing lines (PU-12, PU-21)

"A fixed defect gets a test that fails without the fix, or say why not. Fakes and sample data copy the real shape (URL
scheme, folder or file path)." Add `--only` and `--views` under Commands.

## 6. Component discovery and documentation proposals

| Query | Result today | Fix |
| --- | --- | --- |
| quick filters | command items; no `filter-bar` | keywords; narrow `quick -> command` |
| filter chips with counts | `filter-chips` before `filter-bar` | `filter-chips` description: removable active filters; counted quick filters are `filter-bar` |
| three dot more actions | `confirm-dialog` only | `menu-actions`: overflow, kebab, ellipsis, more actions |
| api key field | `key-value-editor`, `number-input` | `input-group`: api key, secret, reveal |
| diff comparison of fields | `date-field` | `diff`/`compare` synonym; weak-match label |
| review proposed changes before applying | `audio-player`, `confirm-dialog` | weak-match label |
| save bar with unsaved changes | unrelated items | add "save bar, sticky actions" to `inspector-panel` (it has a footer) with an example |
| settings dialog two columns | `master-detail-01` only | `settings-section`, `field`: settings dialog rows |
| media header artwork title metadata | `page-header` ranked second | `page-header`: record header, detail header |
| tri-state / select all in group | not tested | `checkbox` keywords after PU-03 |

Already good: "resizable split pane list and detail", "background task progress with cancel and retry", "overflow menu",
"toolbar with primary action", "password input show hide", "media player", "search online database and pick a result".

Also: PU-06 (primitive API), PU-22 (search per screen part), and record section 4's confirmed defects in
`docs/issues/component-improvements.md`, which currently holds another app's findings only. No starter change in
`AGENTS.md` length is justified: `docs/agent-workflow.md` was read by only 2 sessions, as intended.

## 7. Testing efficiency proposals

**Budgets apply to pictures an agent reads or captures by hand.** `review` may measure every listed view freely. They are
flexible; exceed one with a stated reason.

| Change | Pictures read | Sizes and themes |
| --- | --- | --- |
| Business logic | 0-2 | only if visible text or state changed |
| Minor UI | 2-4 | normal; second theme only if colour or state styling changed |
| Workflow improvement | 4-8 | changed states; small window if rows, toolbars or footers change |
| Major feature | 6-12 | normal and small; each new state once |
| Major layout | 12-20 | small, normal, wide; both themes on representative screens |
| Release verification | 20-30 | changed since last release; the measured set may be larger |

- One agent reads the pictures. Accessibility review uses keyboard and accessibility tree; code, data and function reviewers
  take none. Pass the folder and changed list in each brief, and say what each reviewer does not cover.
- A re-review reads changed pictures only; a first review reads every screen at the normal size. Recapture only affected screens.
- Implementers run targeted tests (they already did). The coordinator runs full end-to-end after integration and after
  corrections. Do not limit unit tests or type check: median 4 and 6 seconds (measured).
- Reviewer count by risk: writes, deletion, IPC or async jobs get code and function review **and a re-check of the fixes**;
  changed layout gets one visual review; new controls or focus flows get an accessibility pass; tested logic or wording gets
  a self-check.
- Package and packaged tests: releases, or changes to Electron, packaging or dependencies.

Measured runs across the build: full end-to-end 32 (28 by the coordinator, median 98 s), full `review` 26, `--only` 3.

**Evidence against cutting too far.** Behind a passing suite, independent review found: a save that reverted the user's edit;
one cover applied to unrelated items; a hand choice silently replaced (found only on re-check); ticks dropped by a finishing
job. Only looking at pictures found most 720x480 layout failures, repeated messages, identical choice buttons, a tooltip over
the save bar, and a spread visible only at 1920x1080. Keep the small and one wide size; no finding was specific to 1366x768.

## 8. Application-specific findings (keep in Music Tagger)

- Online music lookup, fingerprinting, metadata and artwork retrieval, matching and file writing.
- Manual matching by default; match scope precedence over hand matches; how "needs review" is settled.
- Cover precedence and fallback; locked per-track fields; releasing the player before a write.
- Status and count wording; filter choice; default list width; compaction rules for 720x480.
- Remaining app limitations: tight at 720x480; focus lost after Save or row removal (existing guidance not applied).

## 9. Roadmap

| Phase | Work | Reaches |
| --- | --- | --- |
| 0 | Record the findings in `docs/issues/component-improvements.md`; owner decides per row | none |
| 1 Defects | PU-01; PU-02 and PU-03 together; PU-05; PU-04; PU-07; PU-06 | channels A, B (PU-01 C) |
| 2 Guidance and testing | PU-23 first, then PU-09, PU-10, PU-11, PU-12, PU-13, PU-21, PU-22 | channel C |
| 3 Additive extensions | PU-15, PU-16, PU-17, PU-18, PU-19 (after fixes), PU-24, PU-20 | A, B, C |
| 4 New items (experimental) | PU-08, PU-14 | A, B |
| Any time / later | PU-25, PU-26, PU-27; deferred items on a second app | |

**Approval:** only three items have the owner's approval to be added: audio player (done, still experimental), change-review
table (PU-08) and image choice (PU-14). Approval to add is not `approved` status. Everything else needs a decision.

## 10. Source references

**Catalog:** `src/components/ui/{button,checkbox,command,popover}.tsx`; `src/registry/components/{app-toolbar,audio-player,
status-indicator,status-bar,task-progress,filter-bar,menu-actions,confirm-dialog,error-panel,desktop-adapter}`;
`src/registry/layouts/workspace-split-01`; `src/registry/patterns/{master-detail,task-focused}`; `scripts/{ui.mjs,
build-registry.ts}`; `docs/design/{system,patterns}.md`; `docs/issues/component-improvements.md`; `starters/electron/`.

**App** (`app/src/features/` unless noted):

| Topic | Files and symbols |
| --- | --- |
| Selection and scope | `workspace/selection.ts` (`subjectIds`, `aimAt`, `keepTicks`, `prune`), `match-actions.ts`, `grouping.ts` (`menuTarget`) |
| Background work | `workspace/match-actions.ts` (`createClaims`), `reducer.ts`, `use-matching.ts`, `tasks.ts`, `match-progress.tsx` |
| Saving | `workspace/save-bar.tsx`, `save-scope.ts`, `use-saving.ts`, `reducer.ts` (`pendingOf`) |
| Status and actions | `workspace/row-status.ts`, `track-action.ts`, `detail-header.tsx` |
| Review table and images | `metadata/comparison-table.tsx`, `view.ts`; `artwork/*` |
| Layout | `workspace/split-layout.ts`, `workspace-layout.tsx`, `file-list.tsx`, `library-pane.tsx` |
| Close guard | `app/electron/main/{window,index}.ts` |

**App tests:** `app/tests/e2e/{workflow,artwork,simplify}.test.ts`; `app/tests/unit/ui/{selection,save-scope,row-status,
track-action,tasks,split-layout,match-scope,review-fixes}.test.ts`; `app/tests/screens.json`.

**App pictures** (local to the app, not transferred): `out/screenshots/{baseline,round3-before,round4-before,round4-after,
round5-after,round5-final}`. What they show is described in the proposals that rely on them.

**Not verified in this review:** nothing was run or rendered; the Electron close behaviour in PU-01; the "Clear finished" Tab
report; a toast focus loop seen once during the build; the native double clear button; screen-reader behaviour; whether each
source read in the logs was needed; all savings.
