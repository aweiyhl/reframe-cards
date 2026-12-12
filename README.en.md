# reframe-cards

> Turn that knot in your head into five boxes. Write it down. Look again in seven days.

[![verify](https://github.com/aweiyhs/reframe-cards/actions/workflows/verify.yml/badge.svg)](https://github.com/aweiyhs/reframe-cards/actions/workflows/verify.yml)

MIT · zero network requests · no account · static site · your records stay on your own device

[中文](./README.md)

---

## ⚠️ No diagnosis, no assessment, no healing advice

This is a self-recording tool.

**It does not provide psychological diagnosis. It does not provide assessment or scoring. It does not provide healing or therapeutic advice. It does not perform crisis assessment. It does not judge whether you have any mental health condition.**

If you are in crisis, or having thoughts of harming yourself, contact a professional service now. Do not use this tool for that:

- **Mainland China, national psychological aid hotline: 12356** (24 hours)
- **Beijing Suicide Research and Prevention Center: 010-82951332**
- **Emergency: 120**, or go to the nearest emergency department

Full text in [DISCLAIMER.md](./DISCLAIMER.md).

---

## 30-second start

### Option 1: Download the zip, unzip, double-click (no install at all)

1. Click the green `Code` button, then `Download ZIP`
2. Unzip it
3. Find **`reframe-cards.html`** in the folder and double-click it
4. Fill the five boxes and save. Seven days later, open the list and click the card at the top

That file is a single-file build: all code is inlined, so opening it makes no network requests.

Records live in this computer's browser (IndexedDB). To take them out, open the "Data" page and export Markdown or JSON.

Use **Chrome or Edge**. Firefox and Safari work too, with slightly different export behavior.

### Option 2: Open the online demo

[demo](https://aweiyhs.github.io/reframe-cards/)

The demo adds one capability: on desktop Chrome or Edge you can click "Choose a folder" and each card is written to disk as a `.md` file that Obsidian or Typora can open.

### Option 3: Run from source (developers)

```bash
npm ci
npm run dev                       # dev server
npm run build:single              # build, and generate the single-file reframe-cards.html
npm run serve                     # local static server at http://localhost:5178
npm run verify                    # zero-network check + data round-trip check
```

### Which option gives you what

| Option | Install needed | Records live in | Direct `.md` files |
|---|---|---|---|
| Double-click `reframe-cards.html` | None | Browser local database | No, export from the Data page |
| Online demo (desktop Chromium) | None | The folder you pick | Yes, one `.md` per card |
| Online demo (mobile / other browsers) | None | Browser private storage | No, export from the Data page |
| Run from source | Node | Same as the demo | Same as the demo |

**Do not double-click `dist/index.html`.** That is a build artifact; under `file://` browsers block its module scripts and stylesheets via CORS and the page renders blank. Double-click the `reframe-cards.html` in the repository root instead.

---

## What it solves

Four concrete situations, one fixed five-box form, one side-by-side review seven days later.

| What happened | What you do now | What is missing afterwards |
|---|---|---|
| You bombed an exam | Notes app, complain to a friend | The thought was never taken apart |
| You were judged in public | Scroll short videos until it fades | You cannot recall what you actually thought |
| Post-social rumination | Ask an AI, ask a friend | Nothing is kept, next time starts from zero |
| Lying awake on the same thing | Just lie there | Nothing to compare against a week later |

This tool fills exactly one gap: **leave the thought where it was, then put today's version next to it seven days later.**

It does not explain your anxiety. It does not tell you what to do. It does not score you.

---

## The five boxes

Fixed order. No drag and drop. No customization. This is the only structural claim the product makes.

| # | Box | What goes in it |
|---|---|---|
| 01 | Situation | What happened. Time, place, who was there |
| 02 | Automatic thought | The first sentence that showed up, unedited |
| 03 | Evidence for | Facts that stand on the side of that thought |
| 04 | Evidence against | Facts that do not fully agree with it |
| 05 | Alternative thought | What you are more willing to believe after reading both sides |

At review time, the left column is what you wrote then. The right column has two fields for today: **alternative thought, now** and **notes**.

---

## Screenshots

<!-- Screenshot 1: write page -->
![Write page](docs/screenshots/write.png)

<!-- Screenshot 2: the generated .md file -->
![Generated file](docs/screenshots/file.png)

<!-- Screenshot 3: list page with a due card -->
![List](docs/screenshots/due.png)

<!-- Screenshot 4: side-by-side review -->
![Review](docs/screenshots/review.png)

See [docs/screenshots/README.md](./docs/screenshots/README.md) for what each shot needs.

---

## Offline is verifiable

"Zero network requests in the core repo" is not a promise. CI blocks it.

```
npm run check:offline
```

The script does four things:

1. **Dependency allowlist**: anything not listed in `deps-allowlist.json` fails the build. Known network libraries (axios, firebase, telemetry SDKs) are blocked even if someone adds them to the allowlist
2. **Source scan**: `src/` and `index.html` may not contain `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, or `serviceWorker.register`
3. **Bundle scan**: `dist/` may not contain external URLs that would actually be requested
4. **External asset scan**: no external script, link, img, or iframe, and `referrer: no-referrer` is required

There are exactly two exemptions, listed here so nobody thinks the check is rigged. React's production build replaces error messages with `react.dev/errors` link strings, and inline SVG icons carry `www.w3.org` in their `xmlns`. Both are string constants; browsers never request them. The allowlist lives in `URL_ALLOWLIST` inside `scripts/check-offline.mjs` and contains only those two domains.

To verify yourself: open DevTools Network, enable Disable cache, reload. Apart from the initial static files, there should be nothing.

---

## Browser support

Three capability tiers. The UI always tells you which one you are on.

| Tier | Environment | Where records live | One .md per session | Permission remembered |
|---|---|---|---|---|
| A | Chrome / Edge desktop (86+) | The folder you picked | Yes | Yes on Chrome 122+ |
| B | Chrome Android 132+ | Browser private storage (OPFS) | Exportable | Re-authorize each time |
| C | iOS Safari, Firefox, macOS Safari | Browser private storage (OPFS) | Exportable | Not needed |
| Fallback | Older engines | IndexedDB | JSON export only | Not needed |

**No compatibility promise.** Firefox and Safari do not implement the File System Access API. Mozilla's position is negative and WebKit's is oppose, so this will not change soon. Those browsers get full import/export, just without writing directly into your chosen folder.

Records do not migrate between browsers. Move them with JSON export and import.

---

## Where your data lives

- **No server. No account. No telemetry.** There is no analytics code in this repo, and `check:offline` would catch it
- Tier A: each card is a `.md` file in your folder, named like `2026-12-11-1030-exam-a1b2c3d4.md`
- Front matter holds `id / schemaVersion / createdAt / reviewDueAt`. The body is five `##` sections. Obsidian, VS Code, any Markdown editor opens it
- Do not edit the `id` in front matter by hand. If you do, that file stops matching its record
- **JSON is the only lossless format.** Export and import from the Data page. Import deduplicates by `id` and keeps the newer review
- The Markdown bundle export is a reading copy. Do not try to split it back into individual cards

---

## Non-goals

These will not be built. Please do not file issues for them:

- Scales, scoring, diagnosis, screening
- Crisis assessment, risk grading
- Healing advice, exercise recommendations, cognitive distortion labels
- Social features, community, sharing, leaderboards
- Accounts, cloud sync, any server
- Paid tiers, subscriptions
- A general purpose AI chat box
- Anything related to medication, treatment, or clinical care

---

## About AI

V0 has no AI and the main repo is not going to get one.

If it is ever added, the constraints are decided now:

- Separate repo or separate package, **zero dependencies in the main repo**
- **Off by default**. When it is off, no related code path exists
- User API keys stay local. Never in logs, never in telemetry, never in any export
- Cloud mode must state, every single time, which records are about to be sent, and require per-request confirmation

---

## Data citation rules

Any percentage that appears in this README or the docs must satisfy three rules:

1. **State the definition**: who ran the survey, sample size, which instrument, which year
2. **Show all definitions side by side**: if a metric has several published numbers, list them all. Do not pick the largest
3. **Screening positive is not a clinical diagnosis, and not a paying user**: screening instruments detect risk or symptoms, not diagnoses

This repo currently cites no usage data. The tool collects none, so there is no internal "how many people use it" number.

---

## Development

```bash
npm ci
npm run dev             # local dev
npm run build           # type check + build
npm run check:offline   # zero-network check
npm run check:roundtrip # data round-trip check
npm run verify          # both checks
```

TypeScript + React + Vite. Static output, no server. Two runtime dependencies and five dev dependencies, all listed in `deps-allowlist.json`.

Adding a dependency means editing `deps-allowlist.json` and justifying it in the PR. CI enforces this.

---

## Contributing

- Read Non-goals before filing an issue
- For bugs, include browser, OS, and which storage tier you are on
- Never commit real user records, including your own. Use invented sample text

---

## License

[MIT](./LICENSE). Disclaimers and data risk in [DISCLAIMER.md](./DISCLAIMER.md).

The MIT text is unmodified so GitHub recognizes the license. Additional disclaimers live in a separate file and do not conflict with it.
