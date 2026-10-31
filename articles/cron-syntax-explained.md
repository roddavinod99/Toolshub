# Cron Syntax Explained

The direct answer: a cron expression has five fields — **minute, hour, day of month, month, day of week** — separated by spaces. Each field accepts numbers and special characters (`*`, `/`, `,`, `-`). Here is what each field means, how the special characters work, and how to read common schedules without guessing.

## The short answer

A cron job runs when all five fields match the current time. Fields are separated by spaces. The order matters: getting the order wrong schedules your job at the wrong time.

## The five fields

| Position | Field | Allowed values | Special characters |
|---|---|---|---|
| 1 | Minute | 0–59 | `*`, `/`, `,`, `-` |
| 2 | Hour | 0–23 | `*`, `/`, `,`, `-` |
| 3 | Day of month | 1–31 | `*`, `/`, `,`, `-` |
| 4 | Month | 1–12 | `*`, `/`, `,`, `-` |
| 5 | Day of week | 0–7 (0 and 7 = Sunday) | `*`, `/`, `,`, `-` |

*Day of week: 0 and 7 both mean Sunday.*

## Special characters

- `*` — every value
  - `*` in the minute field means every minute.
- `,` — a list
  - `1,15` in the hour field means 01:00 and 15:00.
- `-` — a range
  - `9-17` in the hour field means 09:00 through 17:00.
- `/` — a step
  - `*/15` in the minute field means every 15 minutes (0, 15, 30, 45). `1-30/10` means 1, 11, 21.

## Common examples

| Expression | Meaning |
|---|---|
| `* * * * *` | Every minute |
| `0 * * * *` | Every hour, on the hour |
| `0 0 * * *` | Daily at midnight |
| `0 9 * * 1-5` | Weekdays at 09:00 |
| `0 0 1 * *` | Monthly, on the 1st at midnight |
| `*/15 * * * *` | Every 15 minutes |
| `0 2 * * 0` | Weekly on Sunday at 02:00 |
| `30 4 1 1 *` | Yearly on 1 January at 04:30 |

*All times are in the server's local time zone unless configured otherwise.*

## Time zones

Cron runs in the time zone of the server it is on. If your server is in UTC and you want a job at 09:00 New York time, you need to account for the offset — and daylight saving changes. There is no time zone field in standard cron.

## What cron cannot express

- The last day of the month (without extra scripting).
- "The third Thursday of the month" (without extra scripting).
- Randomised or jittered schedules.

For those, you need a wrapper script or a more advanced scheduler.

## From experience

I once debugged a backup job that never ran because the sysadmin wrote `0 2 * * 0` thinking it meant "daily at 02:00." It actually meant "weekly on Sunday at 02:00." The backups ran once a week instead of every night. We caught it when a restore test failed. The fix was `0 2 * * *`. Always read cron left to right, field by field.

## Reference links

- [Crontab.guru — Cron expression editor](https://crontab.guru/)
- [POSIX crontab specification](https://pubs.opengroup.org/onlinepubs/9699919799/utilities/crontab.html)

Read any cron expression: [Open the cron expression parser](tools/cron.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
