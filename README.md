# my-status

What I am doing now, without the details: [status.kawa.ee](https://status.kawa.ee)

- **Now**: the app, site and song on my Mac, only from a list I choose, and how busy it is
- **Notice**: a line I write on my phone, for an hour, for today or for good
- **Place**: where I am on a map, to about 10 km
- **Health**: steps, sleep, exercise and the heart rate of today, and every other Apple Health type for me alone
- **Purchases**: how many per category from Monzo, sorted by [Jev](https://developers.cloudflare.com/ai/models/typesafe/jev/), never amounts or shops
- **Quotas and rates**: what is left on Claude, Codex, Grok, OpenCode Go and Command Code, and what a pound buys
- **Weather and GitHub**: the weather around the place, and a year of contributions
- **Memos and photos**: the latest public ones of [my-memos](https://github.com/Pleasurecruise/my-memos) and [my-moment](https://github.com/Pleasurecruise/my-moment)
- **To-dos**: from my-workspace, for me alone
- **Receipt**: a day, a week or a month as a picture to share

Each is a widget I can add, remove and drag to its place.

What leaves each device, and who can see it, is in [docs/DATA.md](docs/DATA.md). The same data is an [API](docs/API.md).

## Layout

| Path              | What                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------- |
| `apps/worker`     | API and Monzo import, a Cloudflare Worker in Rust                                         |
| `apps/web`        | The page, in [NSH](https://nsh.dev)                                                       |
| `apps/mac`        | `my-status`, a command that sends what is in use on the Mac, and what it looks up         |
| `apps/mobile`     | iPhone app that chooses what the page shows and uploads health data and the place, in NSH |
| `packages/ui`     | Components, texts and types shared by the page and app                                    |
| `crates/protocol` | Every structure that crosses the network, and its checks                                  |
| `crates/device`   | What a device may send                                                                    |
| `crates/place`    | Reads the position of the iPhone                                                          |
| `crates/health`   | Reads Apple Health                                                                        |

## Commands

| Command                | Does                                               |
| ---------------------- | -------------------------------------------------- |
| `pnpm run dev`         | Runs the Worker with the page                      |
| `pnpm run check`       | Formatting, lint and types, in Rust and TypeScript |
| `pnpm run test`        | All tests, and regenerates the TypeScript types    |
| `pnpm run build`       | Builds the page and the Worker                     |
| `pnpm run install:mac` | Installs the command for the Mac                   |
| `pnpm run deploy`      | See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)       |

Needs Rust with the targets `wasm32-unknown-unknown` and `aarch64-apple-ios`, `worker-build`, and `nsh` with its web component.

## License

[AGPL-3.0](LICENSE)
