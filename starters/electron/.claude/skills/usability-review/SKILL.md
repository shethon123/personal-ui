---
name: usability-review
description: Judge how usable the app's screens are, from the pictures `pnpm run review` takes and the app's purpose. Opinions, kept apart from the measured checks. Use when the owner asks for a usability review, or from app-review.
---

You judge what a person sees; `pnpm run review` measures. Do not fix anything. A new session judges best: one that built the
screens knows what they are meant to say.

1. If `out/review/` has no pictures, or the screens changed since, run `pnpm run review`. Read only Purpose, Screens and tasks,
   and Look in `APP_SPEC.md`, each screen's `task` in `tests/screens.json`, and the pictures. Leave `out/review/report.md` and
   the source closed until step 4: they tell you what was meant, not what is seen.
   One agent does the looking, within "How much to look" in `docs/agent-workflow.md`. In a re-review, read only new and
   changed pictures (`pnpm run review --baseline <earlier pictures>`).
2. In a first review, look at every screen in the normal view with its task in mind, then in the small one where it could differ:
   - What stands out first? Is that what the task needs?
   - Is it clear what to do next, and what will happen?
   - Which word, number or state could be misread? What is missing, or in the way?
   - Is there one clear primary action? Does an action on several items say how many? Is anything said or offered twice, or
     a warning tucked out of sight? (Monitoring screens may rightly show several statuses.)
   - When something is wrong: does it say what happened, whether anything was lost, and what to do now?
   - In the small window, can the task still be done?

   Then across screens: does the same thing look the same, have the same name and work the same way?
3. Write down at most ten findings, worst first. For each: the picture, what is visible there (quote it), who it holds up and
   when, **blocks**, **slows** or **polish**, and a suggestion.
   - Only what you can point at in a picture. What happens after a click, on hover or over time is a question to try, not a
     finding.
   - The questions behind them are those of `docs/design-guide.md`. Its sizes and distances are defaults: a different value is no
     finding by itself, only what it does to the person is.
   - Not what the checks measure (contrast, cut-off text, focus), a difference from a pattern or another app, or a choice
     the owner made in `APP_SPEC.md`, unless it stops the task.
   - Finding little is a fine result. Name up to three things that work well, so that a fix does not lose them.
4. Now test each finding in the running app or the code, and drop what does not hold. Sample data is not a finding.
5. Report under a heading of its own, "Usability review (opinion)": the findings that held, how many you dropped, and what you
   could not judge from pictures. The owner decides what to change.
