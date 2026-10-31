# Time Zones and Daylight Saving Explained

The direct answer: time zones are **political offsets from UTC**, and daylight saving shifts clocks forward or back by an hour twice a year in some regions. Here is how to handle them correctly, why you should store UTC, and how to avoid common bugs.

## The short answer

UTC (Coordinated Universal Time) is the global reference. Every time zone is an offset from UTC — for example, India is UTC+5:30, New York is UTC-5 (or UTC-4 in daylight saving). Daylight saving is a local rule that changes that offset part of the year.

## Why time zones are political, not geographical

Time zones do not follow longitude neatly. China spans five geographical time zones but uses a single offset (UTC+8). The United States spans nine. Some countries observe daylight saving; their neighbours do not. Rules change when governments decide — countries have started or stopped observing daylight saving with little notice.

This means you cannot hard-code offsets. You need a maintained time zone database, such as the IANA time zone database (zoneinfo), which our [time zone converter](tools/timezone.html) uses.

## Store UTC, display local

The golden rule of time zone handling:

- **Store** timestamps in UTC.
- **Convert** to local time only when displaying to the user.
- **Never** store local time without its time zone.

If you store "2:30 PM" without knowing the zone, you cannot tell whether that is London, New York, or Mumbai. UTC removes the ambiguity.

## Daylight saving traps

- **Spring forward.** Clocks jump from 1:59 AM to 3:00 AM. The hour 2:00–2:59 AM does not exist. A scheduled job at 2:30 AM may never run.
- **Fall back.** Clocks jump from 1:59 AM back to 1:00 AM. The hour 1:00–1:59 AM happens twice. A scheduled job at 1:30 AM may run twice.
- **One day is not 24 hours.** On spring-forward day, a day is 23 hours. On fall-back day, it is 25 hours.

## Common bugs

- **Adding 24 hours to "tomorrow."** On a daylight saving boundary, tomorrow may be 23 or 25 hours away.
- **Hard-coding offsets.** "New York is UTC-5" is only true part of the year.
- **Ignoring the user's zone.** Always detect or let the user pick their time zone; do not assume the server's zone.

## From experience

I once debugged a billing system that charged customers at midnight server time. The server was in UTC, but customers were in Sydney. On the night daylight saving started in Australia, the billing job ran an hour early for half the customers and an hour late for the rest. We moved all billing logic to store UTC timestamps and convert to the customer's local zone at display time. The problem vanished.

## Reference links

- [IANA Time Zone Database](https://www.iana.org/time-zones)
- [Time and Date — World time zones](https://www.timeanddate.com/time/zones/)
- [MDN — Internationalization API](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl)

Compare zones yourself: [Open the time zone converter](tools/timezone.html) · [Date format converter](tools/date-format.html)

---

Written by **Vinod Kumar Rodda** — Operator of Toolbench. All calculators run entirely in your browser; nothing you type is uploaded.

Published 29 October 2026
