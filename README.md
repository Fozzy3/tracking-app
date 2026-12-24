<p align="center"><img src="docs/assets/banner.svg" width="100%" alt="tracking-app: Training and study log that works offline"></p>

tracking-app is the phone app Carlos Mora uses to follow his own plan: gym, swimming, English and thesis reading. It shows what is due today, suggests the next weight for each lift and charts the progress. It is a static page that installs like an app and works offline. The interface is in Spanish, under the name **Sistema personal**.

> **Status:** in use since July 2026.

Live site: **https://fozzy3.github.io/tracking-app/** (the plan is encrypted; it opens with a passphrase)

<p align="center"><img src="docs/assets/screenshot.png" width="100%" alt="Three phone screens: today's gym session with the suggested weights, the week with one icon per discipline, and the strength trend of each lift. The exercises and the numbers are made up."></p>

> [!NOTE]
> It is built for one person. To use it with another plan, write your own `plan.json` and encrypt it with your own passphrase.

## What it does

- Lists today's sessions and tasks, and logs pounds and reps, metres swum and minutes of English in a few taps.
- Suggests the next weight and reps from the past sessions: more weight once every set fills the rep range, less when they fall short. Every sixth week is a deload week and does not count as a setback.
- Moves swimming to the next stage when the longest swim without stopping reaches the goal.
- Charts estimated strength per lift, weekly consistency, days of English and sets per muscle.
- Switches to a lighter plan between two dates, for vacations.
- Backs up to a private GitHub repo, encrypted, and can go back to any of the last 30 versions.

```mermaid
flowchart LR
  J[plan.json, ignored by git] -->|encrypt-plan.mjs| E[Encrypted plan in the page]
  E -->|passphrase| A[App on the phone]
  A <--> L[(localStorage)]
  L -->|gzip + AES-GCM| G[(Private GitHub repo)]
  G -->|passphrase| A
```

## Stack

JavaScript (ES modules, no build step, no dependencies) · Service Worker · Web Crypto · hand-drawn SVG icons and charts · GitHub Contents API · GitHub Actions · GitHub Pages

## Run it

Needs Node for the tests and the encryption script. Last run with Node 26.

```bash
python3 -m http.server 8000   # then open http://localhost:8000; modules do not load from file://
node --test                   # the muscle map test needs plan.json and is skipped without it
```

Every push to `main` deploys to GitHub Pages. The deployment stops if it finds personal text or an empty plan.

### Edit the plan

```bash
PASS='your passphrase' node encrypt-plan.mjs
```

It encrypts `plan.json` and writes the result into `js/core/plan.js`. It refuses a passphrase that does not open the current plan; add `CAMBIAR=1` to change it on purpose.

### Cloud backup

Optional. It uploads one file, `sistema.enc`, four seconds after each change and when the app opens, closes or gets its connection back.

1. Create a private repo.
2. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) with *Only select repositories* set to that repo and *Contents: Read and write*. Nothing else.
3. In the app, tap the cloud on the Hoy tab and type the repo, the token and the passphrase.

If the phone is lost, delete the token on GitHub and connect the new phone with another one.

### Privacy

- The plan and the backup are encrypted with AES-GCM, using a key derived from the passphrase with PBKDF2-SHA256 (600,000 iterations). The encrypted plan is public, so anyone can download it and try passphrases: use four or five random words. Changing the passphrase does not protect the versions already in the git history.
- The logs live unencrypted in the phone's `localStorage`, next to the token and the keys. They leave the phone only through the cloud backup or a downloaded copy.
- A content security policy in `index.html` runs only this site's code and allows connections only to this site and `api.github.com`.
- Every page under `fozzy3.github.io` shares that `localStorage`, so no page there should load third-party code.

## Structure

```
index.html             markup, icons and content security policy
css/app.css
js/
  app.js               start-up, tabs, menu and passphrase screen
  core/                dates in Bogotá time, state and migrations, encrypted plan, UI helpers
  training/            coach.js decides weights and stages; view.js draws Hoy and Semana
  cloud/               sync.js encrypts and uploads; view.js is the backup sheet
  english/  thesis/  circuit/
  stats/               charts and muscle map
  reference/           Plan tab
encrypt-plan.mjs       encrypts plan.json into js/core/plan.js
sw.js                  offline copy, network first
test/                  tests for the coach, the backup and the muscle map
docs/assets/           images for this README
```

## Credits

Carlos Mora ([@Fozzy3](https://github.com/Fozzy3)).
