---
name: catalog-add
description: Add a component that an app had to write to this catalog, after the owner approved it. Takes the app's folder.
---

1. Read "Catalog gaps" (the catalog candidates) in the `PLAN.md` of the app folder you were given. Work only on rows the owner marked `yes`, or
   that they name now. If none is, list the open rows and ask. One component at a time.
2. Follow `docs/contributing.md` from step 2. The app's file is the starting point, not the result: take out
   its data, wording and rules, and turn them into typed props. If an existing item could do it with a new prop, propose
   that instead of a new item.
3. Do not change the app. Its status here stays `experimental`; approving is a separate decision by the owner.
4. Report what step 10 of that document asks for, including what you could not check, and ask before committing. Once it is in, write the new id in the last
   column of the app's row, and tell the owner the app can replace its own version with
   `node scripts/ui.mjs install <id> --include-experimental`.
