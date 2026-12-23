---
name: new-app
description: Create a new application from the personal-ui starter. Use when the owner wants to start a new app.
---

1. You need a name and a folder outside this repository (default: `../<name-in-lowercase-with-dashes>`). A spec is
   optional: a file path, or text in the request. Save text as it was written, not improved, to a temporary file.
2. Run `npm run new-app -- <folder> --name "<Name>" [--spec <file>]`. If it refuses the folder, pass on why; do not
   delete or empty anything to make room.
3. Tell the owner to open Claude Code **in the new folder** and type `/app-plan`, after filling in `APP_SPEC.md` if
   there was no spec. Do not start planning or building here: this session has the catalog's instructions, not the app's.
