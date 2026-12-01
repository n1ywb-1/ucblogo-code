# Plan: Repair Copilot Migration Changes

## Problem and scope

Repair the migration defects found in QA of commits `3b44f49` and `0d24cde`:

1. The whitespace hook test is not process-terminating because requiring `format-whitespace.js` activates its top-level stdin listener.
2. The generated-file guard accepts declared array-valued path keys only in its documentation, not in `collectPaths()`.
3. The guard test suite is not registered in `package.json`, so normal source tests do not exercise it.
4. Documentation still contains links or descriptions for the removed `.github/prompts/` migration location.

This plan is read-only. It does not alter repository files or implement fixes. Implementation will require a later explicit start instruction.

## Proposed approach

### 1. Make the whitespace hook testable and correct the `.git` test

- Add a direct-execution guard around the hook's stdin event handling, for example `if (require.main === module)`, following the repository's existing CLI/test seam pattern.
- Retain the existing exported helpers only if needed by tests.
- Replace or supplement the current `.git` exclusion test so it validates behavior without triggering the executable stdin listener. A subprocess-based test is preferred because it exercises the real hook.
- Keep the existing post-edit, read-only, binary, stop-hook, and `.git` coverage.

Acceptance checks:

- `node --test .github/hooks/format-whitespace.test.js` starts and exits successfully.
- The `.git` Markdown fixture is not formatted.
- Existing formatting behavior remains unchanged.

### 2. Complete generated-file path collection

- Update `guard-generated-files.js` so array-valued path keys in `PATH_KEYS` add every string array entry, matching the format-hook implementation.
- Add focused tests for array-valued `paths` and `filePaths` requests, and retain the existing edit, read-only, mixed-batch, and non-generated-file cases.
- Prefer `spawnSync` subprocess tests over module exports unless a shared pure helper is justified.

Acceptance checks:

- Editing `ucblogo.js` through `toolArgs.paths: ["ucblogo.js"]` requires `ask` confirmation.
- The same behavior works for `filePaths` and an array-valued path in a mixed batch.
- Read-only and non-generated-file inputs remain unchanged.

### 3. Register the guard test suite

- Add `.github/hooks/guard-generated-files.test.js` to the explicit file list in the `test:source` package script.
- Consider adding it to `test:format:whitespace` only if that script is intentionally redefined as a general hook suite; otherwise keep it in `test:source`.

Acceptance checks:

- `npm run test:source` includes and passes the guard tests.
- Focused guard tests pass independently.

### 4. Repair stale migration references

- Classify every stale migration reference before editing. Do not treat a file as historical solely because it is under `docs/plans/` or `docs/research/`.
- Live broken references to repair:
  - Exact removed prompt file:
    - `docs/research/ai-usage-accounting-mvp-2026-11-28.md:28` links to `.github/prompts/combined-tdd-deviation.prompt.md`; replace the link target with `.github/skills/combined-tdd-deviation/SKILL.md`.
    - `docs/research/ai-usage-accounting-mvp-2026-11-28.md:116` lists the same removed prompt path; replace the link target and preserve the surrounding dated research evidence.
  - Removed prompt directory:
    - `docs/plans/ai.md:26` links to `.github/prompts/`; replace the target and directory description with `.github/skills/`.
    - `docs/plans/preliminary-copilot-issue-pr-triage.md:132` describes `.github/prompts/` as a candidate prompt-assets location; replace it with a `.github/skills/` native-skill location.
    - `docs/plans/web-edition-subdirectory.md:64` instructs customization updates under `.github/prompts/**`; replace that path with `.github/skills/**`.
- Live exact-file references for the deploy and triage prompts: no live references beyond their migration commit were found, so no additional file edit is required.
- Historical or archival-only references:
  - None confirmed by the repository search. If implementation finds a removed prompt path in genuinely archival text, preserve it only as quoted historical evidence and add a navigation note to the moved skill rather than silently rewriting the evidence.
- Replace exact removed prompt files where found:
  - `.github/prompts/combined-tdd-deviation.prompt.md` -> `.github/skills/combined-tdd-deviation/SKILL.md`
  - `.github/prompts/deploy-pages.prompt.md` -> `.github/skills/deploy-pages/SKILL.md`
  - `.github/prompts/triage-ci.prompt.md` -> `.github/skills/triage-ci/SKILL.md`
- Recheck skill frontmatter for native Copilot fields and the development QA agent's direct-assignment model and tools.

Acceptance checks:

- Repository-wide search outside `docs/plans/repair-migration.md` for stale exact prompt filenames finds no live broken references.
- Repository-wide search outside `docs/plans/repair-migration.md` for live `.github/prompts/` directory links finds no unclassified references.
- Every removed prompt path found is classified as live and repaired or explicitly retained as a dated archival quotation.
- Native skill and agent files remain valid and resolvable.

## Validation plan

Run the smallest relevant checks first, in separate commands:

- `node --test .github/hooks/format-whitespace.test.js`
- `node --test .github/hooks/guard-generated-files.test.js`
- `npm run test:format:whitespace`
- `npm run test:source`
- `git diff --check 3b44f49^..be6aed6` for the migration and repair commit range
- Repository search for removed `.github/prompts/` paths.

Use exact commit identity and report all pass/fail outcomes. If normal source tests require a rebuild or unrelated environment services, report that separately rather than substituting a proxy check.

## Commit plan

- Commit only after focused repair work passes and the staged diff is inspected.
- Keep commits semantic and small: hook testability, guard path collection, test registration/reference cleanup if treated as separate blocks.
- No push or history rewrite.

## Residual risks and scope boundary

- Native Copilot hook field names are implementation-specific; tests should cover observed payload shapes but may not substitute for a real Copilot invocation.
- Updating every historical plan reference can expand scope beyond executable defects; implementation should classify references as live broken links versus archival text before editing.
- No Web Edition build or browser test is required unless validation exposes a build-facing regression.
