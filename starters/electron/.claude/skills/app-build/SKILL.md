---
name: app-build
description: Build the next step of the approved plan in PLAN.md. Use to start or continue development, including in a new session. With --all, build everything that is left; only when the owner asks for that.
argument-hint: "[--all [--model sonnet|opus|haiku]]"
---

Arguments: `$ARGUMENTS`. With `--all`, follow `all.md` in this skill's folder instead of the steps below. With anything else
but nothing, say what is accepted and stop.

1. Read `PLAN.md`, then `APP_SPEC.md`, then `git status` and `git log --oneline -5`. That is the whole handover: do not
   re-read the codebase or search the catalog again for what the plan already names.
2. **Check the approval.** If Approved is `no`, build nothing: show the plan in a few lines and ask for approval as in
   `/app-plan`. If the first 8 characters of `git hash-object APP_SPEC.md` differ from the recorded version, the spec
   changed: say what that means for the plan, update it, and get a new yes before building what is affected.
3. If there are uncommitted changes or the last step is half done, say so in one line and finish that first.
4. **Preflight, once per plan**, unless `PLAN.md` says it passed or nothing is left to install:
   `pnpm run preflight <every id under "To install">`, with `--include-experimental` if the plan has such items. It may take a few
   minutes. `Ready`: write "Preflight passed" and the date under Decisions. `BLOCKED`: write no feature code; give the owner its
   lines and what it says to do next. Do not copy components by hand instead.
   Then build the step in Next, following `AGENTS.md`, also its limits under "When something does not work".
5. If the work shows the plan is wrong, small changes go under Decisions. Anything that changes what the owner gets
   (screens, scope, data, a native feature) needs their yes first.
6. Verify as in `AGENTS.md` step 6. Tick the step only when its checks pass.
7. Update `PLAN.md` before you finish, or when the session is getting long: the step, Next, decisions, and any reusable
   UI you wrote under Catalog gaps. Compress a finished round of work to about 5 lines. A new session must be able to continue from that file alone.
8. Report in a few lines what now works, how to see it, what was checked, and what is next. Go on to the next step only if
   the owner asked for more than one. After the last step, set State to `in review` and suggest `/app-review`.
