# my-status

Read `docs/DATA.md` before changing anything that is sent, stored or shown.

- Raw readings never leave the device. `Rules::apply` in `crates/device`, the daily summaries of `crates/health`, `Place::around` in `crates/protocol` and the `Report` that `apps/mac/src/report` fills are the only ways out.
- Structures that cross the network belong in `crates/protocol`. `packages/ui/src/types/protocol.ts` and `apps/web/public/api/openapi.json` are generated from them by `cargo test`; never edit them. A new route goes in `apps/worker/src/routes.rs`, behind `owner` unless it is for everyone, and in `crates/protocol/src/openapi.rs`. Other TypeScript types go in `packages/ui/src/types`, `apps/web/types.ts`, `apps/mobile/types.ts` or `apps/worker/tests/types.ts`.
- Missing values are `null`. No `??`, `||` or `?.` fallbacks, no `typeof`, `as` or `!`, no optional properties.
- Folders follow features (`health`, `spending`, `ledger`). What several of them use is in `shared`.
- Names, headings and labels are short phrases, not sentences. Comments only say why.
- Text of the page and the iPhone app lives in the locale files, in English, Chinese and Japanese.
- The schema has no migrations. Change `schema.sql` and keep `IF NOT EXISTS`.
- Do not add unit tests after the code is written. Prefer end-to-end tests of whole features that leave a repeatable result. To test a part alone, first list how it can fail, then write the code.
- Before adding complexity for a speculative or very unlikely race or security edge case, explain the concrete failure, its likelihood and the cost, and get agreement.
- Put a rule in types, lint or a test when it can be checked there. Keep prose for judgment calls, and delete text that restates code.
- Run `pnpm run check` and `pnpm run test` before committing. Tests of the Worker need port 8790 free.
