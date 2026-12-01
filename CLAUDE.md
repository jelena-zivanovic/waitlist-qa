# CLAUDE.md

Instructions for Claude Code (and any AI assistant) working in this repository.
Read this before writing or changing tests.

## What this project is
A demo restaurant waitlist app (`app/`) and the Playwright + TypeScript framework that tests it (`src/`, `tests/`).
The tests are the product here. The app exists so there is something real to test.

## Commands
- `npm run db:up` starts PostgreSQL in Docker
- `npm test` runs everything (Playwright starts the app automatically)
- `npm run test:smoke` runs only tests tagged `@smoke`
- `npm run typecheck` must pass before any change is finished
- `npm run eval:defects` runs the seeded-defect eval (see `evals/`)

## Conventions
- **Page Object Model.** Locators and page actions live in `src/pages/`. Specs never contain raw selectors.
- **Locators, in this order:** `getByRole` → `getByLabel` → `getByText` → `getByTestId`. Never CSS classes, XPath or element IDs, because they break when styling changes.
- **No fixed waits.** Never use `waitForTimeout`. Use web-first assertions (`toBeVisible`, `toHaveText`) that retry on their own.
- **Independent tests.** Every test creates its own data with `createParty` or `buildGuest`, which use unique emails. Never depend on data from another test or on test order.
- **Set up through the API, verify through the UI and the database.** UI setup is slow and fragile.
- **Clean up.** The `createParty` fixture cancels what it created. Anything created another way must be cleaned up in the test.
- **Tags.** Tag only the critical happy paths as `@smoke`. Smoke must stay under a few minutes.
- **Test names** describe behaviour a person would understand: "host can cancel a party", not "test DELETE 2".

## Rules for AI-written tests (non-negotiable)
1. **Every expected result needs a source.** It must come from a user story, an acceptance criterion or `docs/`, never from "what the code currently does". If there is no source, stop and ask.
2. **Never change an expected value to make a failing test pass.** A failing test may be a real bug. Report it with evidence and let a human decide.
3. **A test that has never failed proves nothing.** New tests must be shown to fail against a broken version, for example with a seeded defect in `evals/`.
4. **No real data and no secrets.** Use generated test data only. Credentials come from environment variables, never from the code.
5. **Do not touch** `.github/workflows/`, `app/` or `evals/seeded-defects.json` unless the task explicitly asks for it.
6. **Do not commit, push or merge.** A human reviews every change.

See `docs/AI_GUARDRAILS.md` for the full guardrails and the review checklist.

## Definition of done for a new test
- [ ] Follows the conventions above
- [ ] Passes three times in a row: `npx playwright test <file> --repeat-each=3`
- [ ] Fails when the behaviour it checks is broken
- [ ] `npm run typecheck` passes
- [ ] Reviewed by a human
