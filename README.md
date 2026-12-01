# Restaurant Waitlist QA

![PR Smoke Tests](https://github.com/jelena-zivanovic/waitlist-qa/actions/workflows/pr-smoke.yml/badge.svg)
![Nightly Regression](https://github.com/jelena-zivanovic/waitlist-qa/actions/workflows/nightly-regression.yml/badge.svg)

A test automation portfolio project: a small restaurant waitlist app, and the **Playwright + TypeScript** framework that tests it end to end, from the UI through the API to the database, with **AI-assisted testing** kept honest by guardrails and a measurable eval.

**At a glance**

- 67 automated tests: UI, API, database (SQL), boundary and edge cases, accessibility (WCAG 2.1 AA) and mobile
- Page Object Model, custom fixtures, data builders and one-time login with `storageState`
- GitHub Actions: smoke tests on every pull request, nightly cross-browser regression with sharding
- Claude Code setup: `CLAUDE.md`, three agents, a skill, permission guardrails and the Playwright MCP server
- A **seeded-defect eval** that plants real bugs and proves the suite catches them (currently 6 of 6)

| Guest joins the waitlist                  | Host sees the party                               |
| ----------------------------------------- | ------------------------------------------------- |
| ![Guest form](docs/images/guest-form.png) | ![Host dashboard](docs/images/host-dashboard.png) |

## What the app does

Guests search for a restaurant by zip code, see the current wait, and join the waitlist with their party size and preferences (indoor or outdoor seating, wheelchair access, high chair, special requests). Hosts log in to a dashboard where they see waiting parties and can seat or cancel them. Wait times update as the line moves.

The main quality risk is **data consistency**: what the guest submits must match what the API returns, what the database stores and what the host sees.

## Architecture

```mermaid
flowchart LR
    subgraph Tests["Playwright + TypeScript"]
        UI["UI tests<br/>(page objects)"]
        API["API tests<br/>(request context)"]
        DB["Database checks<br/>(SQL)"]
        A11Y["Accessibility<br/>(axe)"]
    end
    subgraph App["Waitlist app"]
        Web["Guest page +<br/>Host Dashboard"]
        REST["REST API<br/>(Express)"]
    end
    PG[("PostgreSQL")]

    UI --> Web
    A11Y --> Web
    Web --> REST
    API --> REST
    REST --> PG
    DB -. "reads only" .-> PG
```

## Run it

You need Node.js 22 and Docker.

```bash
npm install
npx playwright install chromium
npm run db:up        # starts PostgreSQL in Docker
npm test             # Playwright starts the app and runs every test
npm run report       # opens the HTML report
```

Other useful commands:

| Command                    | What it does                                                                 |
| -------------------------- | ---------------------------------------------------------------------------- |
| `npm run test:smoke`       | Only the critical `@smoke` tests                                             |
| `npm run test:api`         | API and database tests only, no browser                                      |
| `npm run test:ui`          | Playwright UI mode, to watch and debug tests                                 |
| `npm run eval:defects`     | The seeded-defect eval (see below)                                           |
| `CROSS_BROWSER=1 npm test` | Adds Firefox and WebKit (run `npx playwright install` first)                 |
| `npm start`                | Runs the app on http://localhost:3000 (host login: `host` / `host-password`) |

![HTML test report](docs/images/test-report.png)

## Test coverage

| Area          | Folder                             | What it checks                                                                                                                                                        |
| ------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI            | `tests/ui/`                        | Search, joining, confirmation, validation messages, host view, cancelling, guest and host in **two browser contexts** at once, an ARIA snapshot of the page structure |
| API           | `tests/api/`                       | Status codes (200, 201, 204, 400, 401, 403, 404, 409), response bodies, PATCH changing only the fields sent, queue positions, concurrent requests, invalid JSON       |
| Boundaries    | `tests/api/boundaries.api.spec.ts` | Data-driven limits: party size 0/1/20/21, name length 50/51, phone 9/10/11 digits, notes 250/251, zip format                                                          |
| Database      | `tests/db/`                        | SQL checks that what the app stored is exactly what was sent: every field and preference, trimming, lower-case email, zip codes keeping their leading zero            |
| Edge cases    | `tests/edge/`                      | Leading-zero zips, O'Brien-style names, accents and hyphens, double-clicking submit, server errors (network mocking with `page.route`)                                |
| Accessibility | `tests/a11y/`                      | axe WCAG 2.1 AA scans of every screen, plus a keyboard-only check                                                                                                     |
| Mobile        | `mobile-chrome` project            | The guest flow on a phone-sized screen                                                                                                                                |

## Framework design

```
src/
  config/env.ts          every setting in one place, from environment variables
  data/testData.ts       buildGuest() and unique emails, so tests never collide
  api/WaitlistApi.ts     API client for setup, cleanup and API tests
  db/Database.ts         read-only SQL helpers: the independent source of truth
  pages/                 Page Object Model (BasePage, GuestWaitlistPage, HostDashboardPage)
  fixtures/index.ts      custom fixtures: page objects, API client, DB, tokens, createParty
tests/
  auth.setup.ts          logs in once and saves the session (storageState)
  ui/ api/ db/ edge/ a11y/
```

Key decisions:

- **Locators** are role- and label-based (`getByRole`, `getByLabel`), never CSS classes or XPath, so they survive styling changes and double as an accessibility check.
- **No fixed waits.** Web-first assertions retry on their own.
- **Set up through the API, verify through the UI and the database.** Fast, and each test checks behaviour from more than one side.
- **Every test owns its data.** The `createParty` fixture creates parties with unique emails and cancels them afterwards, even if the test fails, so tests run fully in parallel.
- **Flakiness is treated as a bug.** The suite passes with `--repeat-each=3`.

## CI/CD

| Workflow                 | When                                  | What                                                                                                                                                                  |
| ------------------------ | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pr-smoke.yml`           | Every pull request and push to `main` | Type-check, then `@smoke` tests on Chromium; HTML report uploaded as an artifact                                                                                      |
| `nightly-regression.yml` | Every night, or on demand             | Full suite on Chromium, Firefox and WebKit, split across 2 machines (sharding), reports merged into one; then the seeded-defect eval, with results in the job summary |

Both use a real PostgreSQL service container. Credentials come from GitHub secrets when they are set.

## AI-assisted testing, with guardrails

I use AI (Claude Code, Copilot and Playwright's AI agents) to design test cases, pick locators and write and debug tests. AI makes that faster, but it can be confidently wrong, so this repo is set up to keep a person in charge of what counts as tested.

**What is in the repo**

- [`CLAUDE.md`](CLAUDE.md): conventions and non-negotiable rules for any AI working here
- [`.claude/agents/`](.claude/agents): `test-case-designer` (user story to test cases, every expected result tied to an acceptance criterion), `locator-picker` (stable locators verified against the real page through the Playwright MCP server) and `test-reviewer` (hunts for tests that pass for the wrong reason)
- [`.claude/skills/write-playwright-test`](.claude/skills/write-playwright-test/SKILL.md): the step-by-step procedure for adding a test, including proving it can fail
- [`.claude/settings.json`](.claude/settings.json): AI can run tests, but cannot commit, push, merge, read secrets or edit CI
- [`docs/AI_GUARDRAILS.md`](docs/AI_GUARDRAILS.md): the full guardrails (security, privacy, human review, code quality) and a review checklist
- [`docs/examples/`](docs/examples/US-101-test-cases.md): test cases for a sample user story, traced to the tests that cover them

**The two rules that matter most**

1. Never change an expected value to make a failing test pass. A failing test might be a real bug.
2. A test that has never failed proves nothing.

## The seeded-defect eval

A green test run only means something if the tests can fail. `npm run eval:defects` checks that:

1. It runs the suite against the normal app. Everything must pass.
2. It restarts the app with **one known bug planted at a time** (`SEEDED_DEFECT=<id>`), and runs the suite again.
3. It records which tests caught each bug in [`evals/results/latest.md`](evals/results/latest.md).

| Seeded defect                      | Real-world impact                          | Caught? |
| ---------------------------------- | ------------------------------------------ | ------- |
| Zip codes lose their leading zero  | Guests in 07030 cannot find the restaurant | Yes     |
| PATCH wipes preferences not sent   | A high chair request is silently lost      | Yes     |
| Party size limit off by one        | Bad data reaches the database              | Yes     |
| Guests can cancel any party        | Anyone can remove others from the line     | Yes     |
| Wait time counts cancelled parties | Guests see longer waits and walk away      | Yes     |
| Host list drops apostrophes        | O'Brien shows as OBrien to the host        | Yes     |

**Why it matters for AI:** when a prompt, an agent or the AI model that helps write tests changes, I re-run the eval. If the detection rate drops, the change does not ship. When a real bug slips past the suite, it gets added to `evals/seeded-defects.json`, so it cannot be missed silently again.

## About

Built by **Jelena Zivanovic**, QA Automation Engineer.
[LinkedIn](https://www.linkedin.com/in/jelena-zivanovic-qa)

The app and its data are fictional and made only for this project.
