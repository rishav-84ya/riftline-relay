<div align="center">

# Rift Rush · Skybound V44

**16 arenas · 10 practice modes · Online and local multiplayer**

[![Rift Rush Skybound V44 — animated tour of the lobby, arenas, inventory, practice and combat](docs/skybound.gif)](https://riftline-relay.officialtips527.workers.dev/)

### [Open the website ↗](https://riftline-relay.officialtips527.workers.dev/) &nbsp; · &nbsp; [Download Android APK ↓](https://riftline-relay.officialtips527.workers.dev/download)

[Install guide](https://riftline-relay.officialtips527.workers.dev/#install) · [How to play](https://riftline-relay.officialtips527.workers.dev/#play) · [Troubleshooting](https://riftline-relay.officialtips527.workers.dev/#help) · [Explore V45](https://rift-rush-skybound-v45.officialtips527.workers.dev/)

Android 8.0+ · Version 44.0.0001 · 9.57 MiB · By [Rishav Chaurasiya](https://github.com/rishav-84ya)

[Worker documentation](WORKER.md) • [Architecture](#network-architecture) • [Builds](#game-builds--development-history) • [Engineering notes](#engineering-notes-v36)

</div>

## Multiplayer infrastructure

![Animated relay architecture](docs/relay-showcase.svg)

The [website](site/) is served by Cloudflare Workers Static Assets. The download is a byte-for-byte copy of the [fixed APK](https://github.com/rishav-84ya/riftline-relay/tree/apk-v44). Keep the two files, checksum and download guide in sync when publishing a new build.

## Project dashboard

| 🎮 Android multiplayer | ☁️ Cloudflare edge |
| :--- | :--- |
| Six-digit rooms, host/guest communication and client synchronization experiments. | WebSocket relay with Room Durable Objects and branch-isolated previews. |
| **⚡ Performance engineering** | **🔐 Pilot accounts** |
| FPS caps, RTT and update-rate diagnostics, buffered remote positions. | SQLite account state, expiring sessions and optional encrypted registry mirror. |

## Cloudflare Worker

> [!IMPORTANT]
> The [V44 website](https://riftline-relay.officialtips527.workers.dev/) shares the Worker with the legacy relay. The APK uses a separate [online preview server](https://riftline-v44-sky-test-riftline-relay.officialtips527.workers.dev/v41/health) for V44 matches.

[Read the dedicated Worker guide →](WORKER.md)

![Animated illustration of Skybound](docs/project-motion.svg)

## Network architecture

```mermaid
flowchart LR
 H[Android host] <-->|WebSocket| W[Cloudflare Worker]
 W <--> R[Room Durable Object]
 G[Android guest] <-->|WebSocket| W
 W --> A[Accounts Durable Object]
 A --> S[(SQLite)]
```

Main retains host-side simulation. The V41 branch explores authoritative server simulation separately; do not assume that branch is deployed.

## Game builds & development history

| Version | Repository resource |
|---|---|
| V36 | [Multiplayer optimization](../../tree/riftline-v36-multiplayer) |
| V41 | [Authoritative server experiment](../../tree/riftline-v41-authoritative-test) |
| V42 | [Arena test](../../tree/riftline-v42-arena-test) |
| V43 | [Light test](../../tree/riftline-v43-light-test) |
| V44 | [Sky test](../../tree/riftline-v44-sky-test) · [Fixed APK (10.0 MB)](https://github.com/rishav-84ya/riftline-relay/blob/apk-v44/Rift-Rush-Fixed.apk) |
| V45 | [Separate game repository](https://github.com/rishav-84ya/rift-rush-skybound-v45) |

The original APK is on the apk-v44 branch. The website serves it at /download. Installation and device compatibility are not re-tested by this documentation change.

## Source explorer

| File / folder | Purpose |
|---|---|
| [worker.js](worker.js) | WebSocket relay |
| [wrangler.toml](wrangler.toml) | Cloudflare configuration |
| [accounts.js](accounts.js) | Pilot account logic |
| [client/](client/) | Client patches |
| [tests/](tests/) | Automated checks |
| [tools/](tools/) | APK patching tools |
| [registry/](registry/) | Registry template |

---

## Engineering notes V36

The guest currently waits for a reply before sending another movement update. At 100 ms round trip plus the 3 ms minimum timer, the best case is about 9.7 replies per second. On a 10 ms hotspot, the 33 ms timer already allows about 30. Severe stalls on a good hotspot therefore need a phone trace as well. Check both the rendered FPS and game update count.

This branch contains a Worker, a client patcher and tests. It has no original APK, keystore or user records. The client patch targets the v36 source patterns. It exits on mismatches. The test build keeps the original package, version and Android bridge. It has not passed a two-phone test.

## Changes and limits

- **Client.** Allow two outstanding LAN requests or five online. Ignore older responses, reject stale input on the host, retry conservatively after errors and buffer remote positions using host timestamps. Local control and host authority stay in place. The existing bridge may still serialize hotspot traffic. A higher snapshot rate can increase host CPU, bandwidth and battery usage. Every response still contains a full snapshot.
- **Relay.** The original TOML correctly maps ROOMS to Room. The host still simulates gameplay. New hosts opt into a fixed UUID routing prefix with wire=2. The Worker skips parsing and re-encoding the nested host game packet on this path. Old hosts retain the JSON envelope. A new host accepts either format and falls back when the old Worker sends JSON. Guest routing remains compatible. No data store calls run on the room path.
- **UI.** Pilot · FPS opens a scrollable settings dialog at the name field, in the lobby and in the pause menu. Choose 30, 45, 60, 90, 120 or Display max. A setting is a cap. Actual rendering depends on the display and WebView. The optional stats label checks visible DOM control rectangles, tries other positions, then hides if they are occupied. Graphics drawn directly inside a canvas do not expose rectangles. Check those on a phone.
- **Login.** Create a pilot, save the private 64-character key once, and use it to sign in again. Select Use pilot name before joining. A user can also play as a guest. The key is generated randomly, with only its verifier stored in SQLite. Session tokens expire after 12 hours and are held in memory in the app. Sign out revokes the active session. No password reset or key recovery is included. Pilot names are cosmetic. This does not enforce verified identities in rooms or sync career progress.
- **Public repository.** Cloudflare SQLite is authoritative. The optional GitHub SQL mirror stores only AES-GCM encrypted pilot UUIDs and nonces on the riftline-pilot-registry branch. It does not contain credentials, sessions or display names. Counts and commit times are public. Never commit secrets. A registry export alone cannot restore login credentials.

## Tests before rollout

Use Node.js 24, Python 3.11+ and Android SDK Build Tools with Java. Run from the repository root.

```powershell
node tests/relay.mjs
node tests/client.mjs
node tools/patch.cjs ".\Riftline-v36-Wide(2).apk"
```

The first test runs the room routes, account lifecycle, rate limit and registry logic with in-memory Node SQLite and a mocked GitHub endpoint. The client test uses a simulated clock, fixed delays, reordered replies, failures and six synthetic HUD layouts. The patcher verifies archive integrity, worker bindings, script syntax and unchanged asset contents. It creates a new Riftline36-test-* output directory. The unsigned APK is for inspection only.

For a signed test copy, substitute your own paths and alias. Enter the keystore password locally at the prompt. Use the original signing key to update an existing installation. Keep the original APK and user data safe.

```powershell
node tools/patch.cjs ".\Riftline-v36-Wide(2).apk" "C:\Android\Sdk\build-tools\35.0.0" "C:\Keys\riftline.jks" "your-alias"
```

For actual Chromium checks, pass the generated web directory to the optional layout test. The script blocks HTTP and WebSocket connections, checks dialog bounds and captures screenshots. A WebView-only startup dependency can require additional native mocks. Inspect the screenshots and verify gameplay HUD elements on Android.

```powershell
npm install --no-save playwright
npx playwright install chromium
node tests/layout.mjs ".\Riftline36-test-XXXXXX\web"
```

## Deployment and account provisioning

Keep the deployment pointed at the intended code branch. Exclude the registry branch from automatic builds. Review the v2-accounts migration and test the Worker locally with Wrangler before deploying. Keep the existing v1 migration. Confirm the rate-limit namespace ID is unique for the account. Use Wrangler with the correct Cloudflare account. The client uses the existing riftline-relay.officialtips527.workers.dev endpoint.

```powershell
npx wrangler dev
```

After staging tests, the deployment command is `npx wrangler deploy`. Account registration and sign-in work without the GitHub mirror once the Worker is deployed. To enable the optional SQL copy, configure two Cloudflare Worker secrets using the dashboard or the commands below.

```powershell
npx wrangler secret put REGISTRY_AES_KEY
npx wrangler secret put GITHUB_REGISTRY_TOKEN
```

Use an independent 32-byte random key encoded as 64 lowercase hexadecimal characters. Keep it in a password manager. One local generator is `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Use a fine-grained token scoped to this repository with Contents read and write. Protect the production branch and limit who can change the deployed Worker. Never paste either value in chat, client code, Git or the TOML. Configure the secrets before the first mirrored registration. A subsequent successful signup or login schedules an alarm for pending IDs.

The alarm batches up to 100 IDs and retries failures after 15 minutes. It checks the current blob SHA before writing. Rotate the mirror file before 950,000 characters, and plan key rotation before replacing the registry encryption key. Ignore the registry branch when merging code. The live copy lives in registry/pilots.sql on that branch. This branch carries only a test template.

## Match acceptance checks

1. Install the same test build on two phones. Start at 60 FPS, enable Match stats, play two minutes on a hotspot and swap the host. Repeat on separate internet connections.
2. Watch FPS, accepted updates/s and RTT at each freeze. Low FPS with steady updates suggests rendering or decoding. Stable FPS with update gaps suggests the network path or native callback scheduling. Smooth numbers with sudden position jumps suggest reconciliation. Measure before raising the cap.
3. Try rapid fire, release, jump, wall collisions, jetpack, weapon switching, death, respawn, pause, resume and reconnect. Confirm the scoreboard, minimap and joysticks remain legible. Verify the second round starts normally.
4. The optional command `node tools/patch.cjs --probe` creates one temporary room on the configured live Worker, sends 60 echo requests with 2 KB replies and reports median and p95 round trip. This same-computer test exercises the legacy routing path. A Delhi–Kathmandu match needs two real connections.

Reference material: [Cloudflare SQLite](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [Worker rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), [Durable Object alarms](https://developers.cloudflare.com/durable-objects/api/alarms/), [GitHub Contents API](https://docs.github.com/en/rest/repos/contents), [Android signing](https://developer.android.com/tools/apksigner).

---

<p align="center">
  <a href="https://github.com/rishav-84ya"><img src="https://raw.githubusercontent.com/rishav-84ya/rishav-84ya/main/art/rishav.png" width="54" height="54" alt="Rishav Chaurasiya pixel portrait"></a><br>
  <strong>Rishav Chaurasiya</strong><br>
  <a href="https://github.com/rishav-84ya">GitHub profile · @rishav-84ya</a> &nbsp; · &nbsp; <a href="https://github.com/rishav-84ya/riftline-relay">Repository</a> &nbsp; · &nbsp; <a href="https://github.com/rishav-84ya?tab=repositories">All projects</a>
</p>
