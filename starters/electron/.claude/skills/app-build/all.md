# /app-build --all

Finish the approved plan in one run, as fast as quality allows. You (the main session) decide, prepare what is shared,
integrate and review. Sonnet implementers write the bulk of the code. Do not report between packages or ask about routine
choices: decide, and put what a later session needs under Decisions.

Options: `--model sonnet|opus|haiku` picks the implementers' model (default `sonnet`). Anything else: say what is
accepted and stop.

## 1. Start

- Do steps 1 and 2 of `SKILL.md`: no approval, no build.
- `--all` is the owner's permission for local commits on the current branch, never for a push or a new branch.
  Commit a changed `APP_SPEC.md` or `PLAN.md` first. Other uncommitted work: if `PLAN.md` explains it (an interrupted
  package, steps already ticked), check it, finish it and commit it; if not, ask before touching it.
- Write `--all from <short commit>` after Next in `PLAN.md`, unless a run is being resumed: the last review starts there.
- Note the catalog's state: `(git -C <Catalog> status --porcelain; git -C <Catalog> diff HEAD) | git hash-object --stdin`.
- Do the preflight, step 4 of `SKILL.md`, before any groundwork or agent. If it is blocked, stop and ask now, not halfway.

## 2. Choose the shape

Use Packages in `PLAN.md`. If it is empty, group the remaining steps there now by the rules in `/app-plan` step 5; that
changes the order of work, not what the owner gets, so it needs no new approval.

- **One package** (most small apps): no shared groundwork and no waves. Give it all to one implementer, or, if this
  session already runs on the implementers' model, build it here without any agent. Do not explore the code first; the
  implementer does.
- **Several:** do the groundwork first, then start every package whose needs are met, all in one message. Packages that
  share a file, or need each other's result, run one after the other.

**Groundwork**, before parallel work only: install every item and npm package the wave needs in one go; write the shared
types, IPC contracts and signatures, with stubs where a package will fill them in; wire routes, menu and other shared
files to those stubs. Interfaces only, no features. Typecheck and commit. From here on shared files are yours.

## 3. Brief

Start each with the `app-implementer` agent and pass the model explicitly. It gets `AGENTS.md` by itself and reads its
steps in `PLAN.md`, so do not retype either. Give it only: which steps, the files it owns, the paths of the shared
interfaces, whether others work at the same time, and what it could not find in those files. A few lines are enough.
While agents run, wait; do not read along or repeat their work. Implementers run targeted tests and leave pictures to the
one agent that reviews them.

A short step left over at the end (a keyboard pass, a last look) is not worth a new agent, which has to read everything
again: do it yourself while finishing.

## 4. Integrate

When a wave is back, once for the whole wave:

1. `git status --short`: every change is in a file its package owns. Then run `pnpm run typecheck`, `pnpm run lint`,
   `pnpm test`, and `pnpm run test:e2e` if `electron/`, app start-up or an e2e test changed. They do not depend on each
   other: start them at the same time, as parallel calls in one message.
2. Read the diff only where a mistake is expensive: `electron/`, IPC contracts, writing or deleting the user's data,
   background jobs, anything the implementer flagged; check a fix there again. Do not open the other files: their tests cover them until the last review.
3. Tick the steps, update Next, Decisions and Catalog gaps, and commit code and `PLAN.md` together, one commit per
   package or wave. Start the next wave.

**Problems.** `BLOCKED`, or a check that fails after integration: answer or explain it to the same agent with
SendMessage, so it keeps its context. If that does not solve it, take it over yourself. Never send the same request twice.
The limits in `AGENTS.md`, "When something does not work", count again from the start for you, once. After that it is a
blocker: section 5.

## 5. Stop for the owner

Commit what is finished, write the question in Next, and ask, when:

- the plan no longer fits in a way that changes what they get (screens, scope, data, a native feature), or the spec
  changed;
- a security rule or test in `AGENTS.md` would have to give way;
- data could be lost, or something outside this folder would change;
- a step marked `Owner:` is next. First finish everything that does not depend on it;
- a failure is past the limits, or its cause is outside this app. Say what does not depend on it and was finished.

## 6. Finish

1. Run every check in `AGENTS.md` under Commands, at the same time where they can: `test:e2e` and `package` both
   write `dist/`, so run those in turn, then `test:packaged`. Fix what fails.
2. Review `git diff <start commit>` as a whole, yourself, also when every check passed: how the packages fit together, the
   Electron boundary, data safety, missing "Done when" lines. Fix what matters, rerun the checks it affects, and commit.
3. Compare the catalog's state with the start. If it differs, tell the owner what changed; do not undo it.
4. Set State to `in review` and continue with `/app-review` from its step 3 (its checks have just run). The owner still
   decides whether the app is done.
