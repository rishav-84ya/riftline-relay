# Cloudflare Worker — Riftline Relay

[![Open Worker](https://img.shields.io/badge/OPEN-WORKER-087F35?style=for-the-badge&logo=cloudflare&logoColor=white)](https://riftline-relay.officialtips527.workers.dev/)

**Endpoint:** https://riftline-relay.officialtips527.workers.dev/

## Architecture on main

The Worker routes WebSocket traffic for six-digit rooms. The host simulates the game; guests exchange messages through the Room Durable Object. The Accounts Durable Object uses SQLite for pilot account state. The AUTH_LIMIT binding limits authentication requests to 20 per 60 seconds. Preview bindings isolate test state.

| Component | Source |
|---|---|
| Relay and room routing | [worker.js](worker.js) |
| Pilot accounts | [accounts.js](accounts.js) |
| Durable Objects and migrations | [wrangler.toml](wrangler.toml) |
| Test suite | [tests](tests/) |

## Interfaces

- `/room/{six-digit-pin}`: WebSocket upgrade route; ordinary HTTP requests are not a gameplay connection.
- `/v1/account/…`: account API family; consult accounts.js for request formats.
- The root URL serves the V44 download page. The game runs on Android. Static assets in site/ include the APK at /download. Keep the assets directory in the deployment build.

## Local development

```sh
npx wrangler dev
node tests/relay.mjs
node tests/client.mjs
```

Deploy only after staging and device testing. Preserve existing migrations, keep credentials in Worker secrets, and do not deploy the registry branch. See the [full engineering notes](README.md#engineering-notes-v36) for provisioning and tests.

## Version boundaries

[V41 authoritative-server experiment](https://github.com/rishav-84ya/riftline-relay/blob/riftline-v41-authoritative-test/V41.md) is separate from main. The deployed revision and live health have not been verified by this documentation update.
