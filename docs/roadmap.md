# Installation roadmap: done

Four phases made installing from this catalog correct, safe and traceable. This page keeps what each one had to achieve and
which tests hold it, so that later work does not undo it. Open work is not listed here: see `docs/issues/install-reliability.md`.

The requirements below are the owner's summary of the original plan. The numbers are those of the resolved backlog rows; their
text is in the git history of the backlog.

## Phase 1: installation correctness

| Requirement | Held by |
|---|---|
| Tests install with the real shadcn CLI into new npm and pnpm apps, then type-check and build them | `npm run test:install` (`tests/install/`) |
| Every template compiles in an app, with no broken import | `tests/install/templates.test.ts`; "the files an app receives" in `tests/registry/distribution.test.ts` |
| `color-scheme` reaches apps, and an app's own value stays | "color-scheme" in `tests/registry/distribution.test.ts`; `tests/install/suite.ts` |
| One pinned shadcn version, everywhere (12) | "the shadcn version" in `tests/registry/distribution.test.ts` |

## Phase 2: installation safety (1 to 4, 9 to 11, 13 to 16)

Held by `tests/cli/install-safety.test.ts`, and with the real CLI by `tests/install/safety.test.ts`.

| Requirement | What it means |
|---|---|
| Conflict detection | Without `--overwrite`, an install stops before the first change and names every file that differs. Noise from shadcn is no conflict |
| Failure restoration | A failed or stopped install puts the files back; one install at a time |
| Accurate dry runs | `--dry-run` changes nothing and lists what the install would change |
| Custom colours are kept | Only `calm-theme --overwrite` replaces an app's colours |
| Invalid flags are rejected | Unknown flags, values and ids, and a damaged manifest, stop the command |

What an install cannot undo is a documented limit: `docs/ai-integration.md`, "What an install changes".

## Phase 3: component distribution (7, 8, 17)

| Requirement | Held by |
|---|---|
| Apps get our versions of customized shadcn files | "our own shared files" in `tests/registry/distribution.test.ts`; "primitives asked for by name are ours" in `tests/install/suite.ts` |
| Each of these files has one source: one registry item delivers it | `OWNERS` in `scripts/build-registry.ts`; "are each delivered by one item, and no file by two" |
| Items that share a dependency install together or one after the other, and our file wins over shadcn's | "depend on shadcn's use-mobile" in `tests/registry/distribution.test.ts`; `metric-comparison` with `data-table`, and `use-mobile`, in `tests/install/safety.test.ts` |

The catalog itself is built and tested with the `recharts` version that apps get (19, fixed after phase 4): "the recharts version"
in `tests/registry/distribution.test.ts`.

Known limit: an app whose `components.json` gives `hooks` another folder also gets shadcn's `use-mobile`
(`docs/ai-integration.md`).

## Phase 4: manifest and starter (5, 6, 18)

| Requirement | Held by |
|---|---|
| The manifest records items, setup items, primitives that came along, and a hash of each file | "what the manifest records" in `tests/cli/install-safety.test.ts` |
| Missing files are detected | `report` lists them: `tests/cli/cli.test.ts` |
| Edited and outdated files are told apart | A stopped install and `--dry-run` say which: "why a file differs" in `tests/cli/install-safety.test.ts`. `report` does not compare with the registry |
| The starter has a manifest, is up to date and stays so | `tests/registry/starter.test.ts`, `tests/cli/new-app.test.ts` |

The hash only explains a conflict. It never decides whether a file is written.
