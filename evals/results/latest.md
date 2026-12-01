# Seeded-defect eval results

Generated: 2026-11-30T16:09:59.369Z  
Baseline: 62 tests, all passing  
**Detection rate: 6 of 6 seeded defects caught (100%)**

| Seeded defect | What it breaks | Caught? | Tests that failed |
| --- | --- | --- | --- |
| `zip_leading_zero` | Guests in zip codes that start with zero cannot find the restaurant. | Yes | 7 |
| `patch_wipes_preferences` | A host changes the party size and the guest's high chair request is silently lost. | Yes | 2 |
| `party_size_off_by_one` | Bad data reaches the database and causes a server error instead of a clear message. | Yes | 2 |
| `guest_can_cancel` | Any logged-in guest can cancel other people's places in line. | Yes | 1 |
| `wait_counts_cancelled` | Guests see longer waits than reality and may walk away. | Yes | 1 |
| `apostrophe_dropped_on_host_list` | Hosts call out the wrong name and cannot match guests to the list. | Yes | 1 |

## Which tests caught each defect

### `zip_leading_zero`
Search converts the zip code to a number, so 07030 becomes 7030 and the restaurant disappears.

- Restaurant search by zip code > a zip code that starts with zero still finds the restaurant [api]
- Accessibility (WCAG 2.1 AA) > logged in > host dashboard has no violations [chromium]
- Edge cases real guests hit > searching a zip code that starts with zero finds the restaurant [chromium]
- Edge cases real guests hit > a name with an apostrophe shows correctly for the host [chromium]
- Host Dashboard > host sees a new party with its preferences [chromium]
- Host Dashboard > host can cancel a party, and it leaves the waitlist [chromium]
- Guest and host at the same time > a party a guest submits shows up for the host [chromium]

### `patch_wipes_preferences`
PATCH behaves like PUT and resets every preference that was not sent.

- Parties API > PATCH updates only the fields that were sent [api]
- Data stored in the database > a host update changes only the intended columns [api]

### `party_size_off_by_one`
Validation allows a party of 21 (the limit is 20).

- Boundary values when joining the waitlist > party size 21 is rejected [api]
- Boundary values when joining the waitlist > PATCH applies the same party size limit as create [api]

### `guest_can_cancel`
The DELETE endpoint accepts a guest token instead of requiring a host.

- Authentication and permissions > a guest token cannot cancel someone else's party (403) [api]

### `wait_counts_cancelled`
Queue position and wait time still count cancelled parties.

- Parties API > cancelling a party moves the guests behind it up the line [api]

### `apostrophe_dropped_on_host_list`
The host list strips apostrophes from last names (O'Brien becomes OBrien).

- Edge cases real guests hit > a name with an apostrophe shows correctly for the host [chromium]
