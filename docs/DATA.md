# Data and privacy

A device decides what leaves it, the Worker checks that again, and only part of it is public.

| Data                | Read from                                                                                                   | Sent and kept                                                                                                                                                          | Public                                     |
| ------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Front app           | [NSWorkspace](https://developer.apple.com/documentation/appkit/nsworkspace/frontmostapplication)            | Name and icon from the owner's list, and its [category](https://developer.apple.com/documentation/bundleresources/information-property-list/lsapplicationcategorytype) | Same                                       |
| Site in Chrome      | [AppleScript](https://www.chromium.org/developers/design-documents/applescript/), never in incognito        | The owner's label for it                                                                                                                                               | Same                                       |
| Song in QQ Music    | MediaRemote, which is private to macOS, and only for QQ Music                                               | Title, artist, playing or paused                                                                                                                                       | Same                                       |
| Load of the Mac     | macOS                                                                                                       | CPU in percent, memory and disk in bytes                                                                                                                               | Same                                       |
| Place               | [CLLocationManager](https://developer.apple.com/documentation/corelocation/cllocationmanager)               | A cell of 0.1 degrees                                                                                                                                                  | Same, with a map and the city              |
| Steps, exercise     | [HealthKit](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier)                   | Daily total                                                                                                                                                            | 371 days, and monthly averages             |
| Sleep               | [sleepAnalysis](https://developer.apple.com/documentation/healthkit/hkcategorytypeidentifier/sleepanalysis) | Minutes per stage and their order, no time of day                                                                                                                      | Same as steps, and the stages of 14 nights |
| Heart rate of today | [HealthKit](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/heartrate)         | Average, lowest and highest per half hour                                                                                                                              | Same                                       |
| Other Health types  | [HealthKit](https://developer.apple.com/documentation/healthkit/data-types)                                 | A summary per day                                                                                                                                                      | Nothing                                    |
| Purchases           | [Monzo](https://docs.monzo.com/#transactions)                                                               | The transaction                                                                                                                                                        | Number per category and day, for 31 days   |
| Coding agents       | Claude, Codex and Grok, as signed in on the Mac                                                             | Percent left and reset time of each window                                                                                                                             | Same                                       |
| Weather             | [Open-Meteo](https://open-meteo.com/en/docs)                                                                | The current weather and the next 6 hours                                                                                                                               | Same, unless the place is hidden           |
| GitHub              | [contributionCalendar](https://docs.github.com/en/graphql/reference/objects#contributioncalendar)           | Contributions per day                                                                                                                                                  | Same                                       |
| To-dos              | The database of my-workspace                                                                                | Date, text and whether it is done, from today on                                                                                                                       | Nothing                                    |
| Notice              | The owner writes it                                                                                         | Text and end                                                                                                                                                           | Text                                       |

Apps and sites that are not on the owner's list, and window titles, are never sent. Types that hold raw readings implement neither `Serialize` nor `Debug`, so code that sends or logs one does not compile. Every structure that is sent is in `crates/protocol`.

## Access

Anyone can read the public data. The owner can also read the rest, hide sections, and write. [my-auth](https://auth.yiming1234.cn) signs the owner in with PKCE, and the Worker compares the user id with `OWNER_ID`. D1 keeps only the hash of a session.

| Client       | Session                         | Lasts              |
| ------------ | ------------------------------- | ------------------ |
| Browser      | `HttpOnly` cookie               | 30 days            |
| Mac, iPhone  | Keychain, on this device only   | 1 year             |
| Other client | Access token, see [API](API.md) | As my-auth decides |

A device gets its code at `my-status://signed-in` or a free port of `127.0.0.1` and trades it at `POST /auth/device`. It never holds a token of my-auth.

## Presence

The Mac follows `~/Library/Application Support/my-status/rules.json`, which `my-status edit` opens. It sends a change within 5 seconds and repeats itself every 60. A Durable Object keeps the last snapshot in memory only, for 120 seconds. `sequence` only grows, so a late snapshot cannot undo a clear. A locked screen, 10 minutes without input, or `my-status stop` clears it.

The format is Companion Presence v2 by Innei ([schema](https://github.com/mx-space/core/blob/master/apps/core/src/modules/companion/companion.schema.ts)), without pairing, window titles and the media timeline.

## Report of the Mac

Every 5 minutes the Mac looks up what the Worker cannot reach and sends it as one report. A part it could not read is left out, so the last one stays; `my-status status` prints why. D1 keeps only the last report.

- Claude is asked with the session of Claude Code in the keychain, which is only read and never sent anywhere but to Anthropic. Codex and Grok are asked through their own command, GitHub through `gh`.
- Open-Meteo gets the cell of 0.1 degrees that the page shows, never a finer position. Weather older than 3 hours is not shown.
- What was left of a quota is dropped once its window has ended, because the Mac may have slept since.
- To-dos leave out their calendar, place and description, and only the owner can read them.

## Widgets

The owner chooses the widgets of the page and their order with the edit button. D1 keeps the layout, and everyone gets the same one, without the widgets only the owner can read. Removing a widget only takes it off the page: to stop the API from answering, hide the section in the settings.

## Notice

A line of up to 60 characters from the iPhone, for an hour, for today or until it is taken down. It is shown even while presence is hidden.

## Place

The iPhone rounds its position to a fixed grid before it sends it: random noise would average out. In England a cell is 11 by 7 km. D1 keeps the last one, without a time. iOS reports moves of about 500 metres if access is set to Always.

The Worker draws the map from [OpenFreeMap](https://openfreemap.org) tiles, so a visitor's browser contacts no third party.

## Health

Every type is kept for its whole history, as one summary per day under its HealthKit identifier. `crates/protocol/src/health/catalog.rs` lists them. Apple does not share the Sleep Score. Workout routes, electrocardiograms, audiograms, medication, state of mind, clinical records and the date of birth are not read.

- The first sync uploads everything in batches of 50 days and goes on where it stopped.
- Later syncs start 7 days before the last one and replace those days, because a watch can be late.
- iOS wakes the app at most once an hour for new steps, sleep or workouts. Health cannot be read while the phone is locked.
- The heart rate of the day is sent once in each half hour in which the watch hands over a reading. Every upload holds the day from midnight, so what a locked phone could not read follows later. D1 keeps one day. It is public with its time of day, so it shows roughly when the owner sleeps and trains.
- When iOS asks how much to share, choose All Recorded Data. The app cannot tell when it gets less.
- Sleep belongs to the day it ends on, counted from 18:00 the evening before.

## Monzo

Monzo does not [sign its webhook](https://docs.monzo.com/#webhooks), so the address ends in a random key and a call only starts an import. The import also runs when the last one is 3 hours old, reads the last 30 days and writes what changed. Only payments are kept: money that comes in, refunds included, is not. Only the timer renews the access, because a refresh token works once. Disconnecting [logs out](https://docs.monzo.com/#log-out).

[Jev](https://developers.cloudflare.com/ai/models/typesafe/jev/) sorts each new purchase once. It gets the merchant, the description, the amount and Monzo's category through the AI Gateway, which keeps no log of it.

## Other sources

| Route              | Source                                                                         | Cached    |
| ------------------ | ------------------------------------------------------------------------------ | --------- |
| `GET /api/map`     | [OpenMapTiles](https://openmaptiles.org/schema/) of OpenStreetMap              | 7 days    |
| `GET /api/rates`   | [European Central Bank](https://data.ecb.europa.eu/help/api/data)              | 1 hour    |
| `GET /api/memos`   | Public memos of [memos.kawa.ee](https://memos.kawa.ee)                         | 5 minutes |
| `GET /api/photos`  | Public photos of [moment.kawa.ee](https://moment.kawa.ee), without their place | 5 minutes |
| `GET /api/quotas`  | OpenCode Go `usage`, Command Code `billing/credits` (undocumented)             | 5 minutes |
| `GET /api/balance` | [DeepSeek](https://api-docs.deepseek.com/api/get-user-balance)                 | 5 minutes |

Quotas and the balance go through the AI Gateway `default`, which holds the keys. Only percentages, reset times and the balance are kept from the answers.

Memos and photos are read without a credential, so nothing private can come along. The browser loads the photos from `moment.kawa.ee`, the only other host the page contacts.

## Transport

HTTPS only, except to `127.0.0.1`, and no redirects. A body with an unknown field, a value outside the rules or more than 16 KB (64 KB for the report, 2 MB for Health) is refused. Request logs are off and traces drop the query string, because sign-in and Monzo addresses carry a code or a key.
