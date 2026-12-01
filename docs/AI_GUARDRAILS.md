# AI guardrails for QA

AI tools (Claude Code, Copilot and Playwright's AI agents) help write and maintain the tests in this project.
They make the work faster, but they can also be confidently wrong. These guardrails keep a human in charge of what counts as "tested".

## 1. Security and privacy
| Guardrail | How it is enforced |
| --- | --- |
| No real customer data in prompts or test data | `buildGuest()` generates fake data; `CLAUDE.md` rule 4 |
| No secrets in code or prompts | Credentials come from environment variables and CI secrets; `.claude/settings.json` blocks reading `.env` and saved login sessions |
| No production access | Tests only run against a local or CI database the test suite owns |
| Approved tools only | AI runs with the permissions in `.claude/settings.json`, not open access |

## 2. Human review
| Guardrail | How it is enforced |
| --- | --- |
| AI never commits, pushes or merges | `git commit`, `git push` and `git merge` are denied in `.claude/settings.json` |
| CI and the eval's defect list cannot be changed by AI | Edits to `.github/workflows/` and `evals/seeded-defects.json` are denied |
| Every AI-written test is reviewed | The `test-reviewer` agent checks first, then a person reviews the pull request |

## 3. Code and test quality
| Guardrail | How it is enforced |
| --- | --- |
| Every expected result has a source | `test-case-designer` must cite the acceptance criterion; unclear results become open questions, not guesses |
| Never "fix" a test by changing the expected value | `CLAUDE.md` rule 2; `test-reviewer` flags it as a possible real bug |
| A test must be able to fail | The `write-playwright-test` skill requires running new tests against a seeded defect |
| Stable locators only | The `locator-picker` agent verifies each locator against the real page and never uses CSS classes or XPath |
| No flaky patterns | No `waitForTimeout`, unique data per test, `--repeat-each=3` before merge |

## 4. Measuring it: the seeded-defect eval
Rules are only useful if we can check them. `npm run eval:defects` plants one known bug at a time in the app and records which tests catch it (see `evals/results/latest.md`).

We re-run it:
- when tests are added or rewritten, especially by AI
- when a prompt, agent or AI model used to write tests changes

If the detection rate goes down, the change is not merged until we understand why. When we find a real bug the suite missed, we add it to `evals/seeded-defects.json`, so it can never be missed silently again.

## Review checklist for AI-written tests
- [ ] The test name matches what it actually checks
- [ ] Every expected value traces to a requirement
- [ ] No expected value was changed to make a test pass
- [ ] It fails against the relevant seeded defect
- [ ] Locators are role- or label-based, inside page objects
- [ ] It creates its own data and cleans it up
- [ ] It passes three runs in a row
