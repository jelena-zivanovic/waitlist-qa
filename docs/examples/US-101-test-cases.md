# Test cases for US-101 (format produced by the `test-case-designer` agent)

This shows the expected output format of the agent, for the story in `docs/user-stories/US-101-seating-preferences.md`.
Each row was reviewed by a person, and the **Automated in** column links it to the test that covers it.

| ID | Title | Type | Test data | Expected result | Source | Automated in |
| --- | --- | --- | --- | --- | --- | --- |
| TC-1 | Default seating is No preference | Positive | Open the form | "No preference" is selected | AC-1 | Manual (visual) |
| TC-2 | Guest joins with Outdoor and a high chair | Positive | Outdoor, high chair | Saved as outdoor + high chair | AC-1, AC-2, AC-4 | `tests/ui/guest-join.spec.ts` |
| TC-3 | Host sees seating and needs | Positive | Indoor, wheelchair, high chair | Row shows "Indoor" and "Wheelchair, High chair" | AC-4 | `tests/ui/host-dashboard.spec.ts` |
| TC-4 | Special request at the limit | Boundary | 250 characters | Accepted (201) | AC-3 | `tests/api/boundaries.api.spec.ts` |
| TC-5 | Special request past the limit | Boundary | 251 characters | Rejected (400) | AC-3 | `tests/api/boundaries.api.spec.ts` |
| TC-6 | Preferences survive a party size change | Negative | PATCH partySize only | Seating, high chair and notes unchanged | AC-5 | `tests/api/parties.api.spec.ts`, `tests/db/data-integrity.spec.ts` |
| TC-7 | Invalid seating value | Negative | seating = "patio" | Rejected (400) | AC-1 | Not yet automated |
| TC-8 | Preferences stored exactly in the database | Positive | Indoor, wheelchair, notes | Database row matches | AC-4 | `tests/db/data-integrity.spec.ts` |

## Open questions (sent to the product owner, not guessed)
1. Can a guest change their preferences after joining, or only the host?
2. Should special requests be visible to the guest on the confirmation?
