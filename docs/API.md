# API

[`/api/openapi.json`](https://status.kawa.ee/api/openapi.json) describes every route. It is generated from `crates/protocol`, and the tests of the Worker call every route it lists.

```sh
curl -H "Authorization: Bearer $TOKEN" \
  "https://status.kawa.ee/api/health/records?type=HKQuantityTypeIdentifierHeartRate&from=2026-01-01&to=2026-12-31"
```

Public routes answer anyone, from any site. The others need an access token that my-auth issued to the owner for `https://status.kawa.ee`; [`/auth.md`](https://status.kawa.ee/auth.md) says how to get one. A wrong token is refused on public routes too, if the owner would see more there.

- An error is `{ "error": "…" }`. 400 is a wrong shape, 422 a value outside the rules, 409 an older presence than the last, 502 a source that did not answer.
- Something hidden is `null`, not an error.
- `from` and `to` are both included and span at most 366 days. Without them a route answers the last 30 days.
- Ledger amounts are in minor units, and negative when money was spent.
- Only `GET /api/status` is worth polling. Its `layout` lists the widgets of the page.

Clients can find my-auth and this document through `/.well-known/oauth-protected-resource`, `/.well-known/api-catalog` and `/llms.txt`.
