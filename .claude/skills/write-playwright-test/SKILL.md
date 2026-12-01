---
name: write-playwright-test
description: Step-by-step procedure for adding a new Playwright test to this framework, from test case to reviewed, proven test. Use whenever asked to automate a test case.
---

# Writing a Playwright test in this project

Follow these steps in order. Do not skip step 6.

1. **Start from a test case with a source.** The expected result must trace back to an acceptance criterion. If the test case came from the `test-case-designer` agent, check its Source column. No source means ask first.

2. **Pick the right place.**
   - Pure API behaviour → `tests/api/`
   - What is stored in the database → `tests/db/`
   - What a user sees → `tests/ui/`
   - Unusual but real situations → `tests/edge/`
   - Accessibility → `tests/a11y/`

3. **Reuse the framework.**
   - Data: `buildGuest()` or the `createParty` fixture (unique email, automatic cleanup)
   - Pages: add missing locators and actions to `src/pages/`, using the `locator-picker` agent's rules
   - API calls: `WaitlistApi` in `src/api/`
   - Database checks: `Database` in `src/db/`

4. **Write the test.** One behaviour per test, a name a person would understand, web-first assertions, no `waitForTimeout`. Tag it `@smoke` only if it is a critical happy path.

5. **Run it.** `npx playwright test <file> --repeat-each=3` and `npm run typecheck`.

6. **Prove it can fail.** Run it against a broken app, either a matching seeded defect (`SEEDED_DEFECT=<id> npx playwright test <file>`) or a temporary local change. If it still passes, the test is not checking what it claims to.

7. **Ask for review.** Run the `test-reviewer` agent, then hand it to a human. Never commit or push.
