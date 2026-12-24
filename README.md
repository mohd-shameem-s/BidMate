<div align="center">

<img src="static/favicon.png" alt="Last Raise Logo" width="96">

# Last Raise

### The Auction Arena

**One More Bid. One More Chance.**

![Version](https://img.shields.io/badge/Version-1.2.0-7658EE?style=flat-square)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-24%20Passed-brightgreen?style=flat-square)

A lightweight, real-time multiplayer virtual auction game built for
friends, strategy and friendly competition.

[![Play Last Raise](https://img.shields.io/badge/PLAY_LAST_RAISE-7658EE?style=for-the-badge&logo=googlechrome&logoColor=white)](https://last-raise.vercel.app)
[![GitHub Releases](https://img.shields.io/badge/RELEASES-24292E?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mohd-shameem-s/Last-Raise/releases)

**Virtual bids. Real excitement. No real money.**

</div>

---

## About Last Raise

Last Raise brings the excitement of live auctions into a competitive
multiplayer gaming experience. Create private rooms, invite friends,
build wishlists, manage virtual budgets and compete for the winning bid.

The idea originated from playing friendly auction games with friends
after discovering an Instagram reel, further inspired by the excitement
and strategy of the IPL 2026 mini auction.

Last Raise combines strategy, competition, entertainment and social
interaction in a lightweight application designed for both desktop
and mobile devices.

Every bid is a decision. Every auction is a new challenge.

---

## Key Features

| Feature | Description |
| --- | --- |
| Multiplayer | Real-time auctions for 2–8 players |
| Private Rooms | Invitation codes, shareable links and optional passwords |
| Auction Modes | Classic, Rapid, IPL-style and Custom |
| Virtual Wallets | Configurable budgets, currencies and bidding increments |
| Fair Bidding | Server-side bid, wallet and auction rule validation |
| Shared Wishlist | Item management, categories, images and duplicate prevention |
| Player Readiness | Readiness confirmations and interactive reminders |
| Host Controls | Member management, pause, resume and early auction termination |
| Player Presence | Online, reconnecting, offline and left indicators |
| Authentication | Guest access, registration, login and optional Google Sign-In |
| Personalization | Eight illustrated avatars, team names, logos and colours |
| Live Chat | Communication between room participants |
| Emoji Reactions | Six floating reactions shared with players in real time |
| Countdown | Animated five-second pre-auction countdown |
| Audio Experience | Five sound themes, previews and volume controls |
| Results | Purchase comparison, spending statistics and CSV export |
| Auction History | Persistent records of previous auctions |
| Rematch | Host-initiated and player-initiated rematch requests |
| Appearance | Light and dark themes with saved preferences |
| Responsive UI | Optimized desktop and mobile layouts |
| PWA | Installable application on supported devices |
| Cloud Storage | Neon PostgreSQL with local SQLite support |

---

## Game Experience

Last Raise includes several interactive features designed to make
every auction engaging:

- Cinematic gavel-strike introduction with an animated logo reveal.
- Startup animation replay after reopening following 15 minutes
  of inactivity.
- Synchronized countdown with an animated hourglass.
- Floating multiplayer emoji reactions.
- Interactive readiness reminders and rematch invitations.
- Smooth animated side navigation.
- Compact mobile room controls.
- Simplified invitation sharing.
- Customizable sound themes and haptic feedback.
- Accessible navigation and reduced-motion support.

The interface uses native CSS and JavaScript without requiring a
heavyweight frontend framework.

---

## Application Screenshots

Explore the Last Raise gaming experience, from entering the application
and creating a private room to competing in real-time multiplayer auctions.

### Authentication

A welcoming interface with guest access, account registration,
login and illustrated avatar selection.

<div align="center">
    <img src="docs/screenshots/01-authentication.png"
         alt="Last Raise Authentication Screen"
         width="100%">
</div>

### Home Screen

A compact and responsive dashboard to create private auctions,
join friends, configure game settings and explore auction modes.

<div align="center">
    <img src="docs/screenshots/02-home.png"
         alt="Last Raise Home Screen"
         width="100%">
</div>

### Auction Lobby

Build a shared wishlist, manage room participants, configure
auction settings and confirm player readiness before gameplay.

<div align="center">
    <img src="docs/screenshots/03-lobby.png"
         alt="Last Raise Multiplayer Auction Lobby"
         width="100%">
</div>

### Live Auction Arena

Compete in real-time auctions using virtual wallets, synchronized
countdowns, interactive bidding controls, live chat and player reactions.

<div align="center">
    <img src="docs/screenshots/04-live-auction.png"
         alt="Last Raise Live Auction Arena"
         width="100%">
</div>

---

## Auction Modes

| Mode | Default Timer | Experience |
| --- | --- | --- |
| Classic | 15 seconds | Traditional auction experience |
| Rapid | 8 seconds | Fast-paced competitive bidding |
| IPL-style | 30 seconds | Cricket-inspired auctions |
| Custom | 5–60 seconds | Fully configurable auction settings |

All auction modes use individual virtual wallets.

IPL-style auctions offer cricket-inspired bidding without mandatory
squad quota enforcement.

---

## How to Play

1. Continue as a guest, sign in or create an account.
2. Create a private room or join using an invitation code or link.
3. Configure your auction mode, budget and bidding settings.
4. Add items to the shared wishlist.
5. All participating players, including the host, confirm readiness.
6. Let the host start the auction.
7. Wait for the five-second countdown.
8. Place bids, pass on items and manage your virtual wallet.
9. React and communicate with friends during gameplay.
10. Review the results, return home or request a rematch.

### Auction Rules

- A minimum of two available players and one item is required.
- All participating players must confirm readiness.
- Players cannot bid beyond their virtual wallet balance.
- Accepted bids reset the countdown unless the item is sold immediately.
- The highest bidder cannot pass or bid again until outbid.
- Passing applies only to the current item and round.
- Unsold items receive a second auction opportunity.
- Wallet balances carry over between auction rounds.
- Host-specific actions require server-side authorization.

---

## Sound Themes

Last Raise includes five customizable audio experiences.

| Sound Theme | Style |
| --- | --- |
| Neon Pulse | Modern electronic feedback |
| Cyber Arena | Futuristic competitive sounds |
| Royal Auction | Premium and refined auction effects |
| Arcade Rush | Energetic arcade-style feedback |
| Zen Flow | Soft and minimal notifications |

Players can customize sound preferences through:

- Global sound toggle.
- Master volume control.
- Individual audio categories.
- Interactive sound previews.
- Auction and countdown notifications.
- Victory and connection alerts.
- Mobile vibration on supported devices.

Audio playback and vibration depend on browser and device support.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Python, FastAPI, Pydantic |
| Application Server | Uvicorn |
| Production Database | Neon PostgreSQL |
| Local Database | SQLite |
| Database Driver | Psycopg |
| Live Synchronization | REST API, WebSockets and cloud snapshots |
| Authentication | Bearer Tokens, Google OAuth |
| Audio | Web Audio API |
| Mobile Experience | Progressive Web App |
| Testing | pytest, HTTPX, Node.js, Playwright |
| Containerization | Docker, Docker Compose |
| Reverse Proxy | Caddy |
| Version Control | Git, GitHub |
| CI/CD | GitHub Actions, Vercel |
| Cloud Hosting | Vercel |

---

## Application Architecture

```mermaid
flowchart TD
    A["Desktop Browser"] --> C["Last Raise Frontend"]
    B["Mobile Browser / PWA"] --> C

    C <-->|REST API / Live Updates| D["FastAPI Backend"]

    D --> E["Authentication"]
    D --> F["Auction Engine"]
    D --> G["Room Management"]
    D --> H["Database Layer"]

    H --> I["Neon PostgreSQL - Production"]
    H --> J["SQLite - Local Development"]

    K["GitHub Repository"] --> L["Vercel Deployment"]
    L --> D
```

---

## Performance and Accessibility

Last Raise is designed to provide responsive gameplay while minimizing
unnecessary resource usage.

- Lightweight frontend without large JavaScript frameworks.
- Native CSS animations and micro-interactions.
- Efficient countdown and emoji reaction rendering.
- PostgreSQL connection pooling.
- Optimized database operations.
- Concurrent bidding protection.
- Lightweight image assets.
- Browser-based audio with a compressed startup sound.
- Responsive desktop and mobile layouts.
- Reduced-motion accessibility support.
- Saved appearance and sound preferences.

Scrolling remains available where necessary for smaller screens,
keyboard input and accessibility.

Cloud latency, hosting limits and database wake-up times may affect
application responsiveness.

---

## Getting Started

### Prerequisites

- Python 3.10 or later.
- Git.
- Modern web browser.
- Node.js for build and JavaScript checks.
- Docker (optional).

### 1. Clone the Repository

```bash
git clone https://github.com/mohd-shameem-s/Last-Raise.git
cd Last-Raise
```

### 2. Create a Virtual Environment

```bash
python -m venv .venv
```

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

Linux/macOS:

```bash
source .venv/bin/activate
```

### 3. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Start the Application

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### 5. Open in Your Browser

Visit [http://localhost:8000](http://localhost:8000).

SQLite is used for local development when a PostgreSQL connection
is not configured.

### Local Network Play

Players connected to the same trusted Wi-Fi network can join using
the host computer's local IP address.

Start the server using:

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Do not expose the local development server directly to the
public internet.

---

## Cloud Deployment

| Resource | Information |
| --- | --- |
| Live Application | [Play Last Raise](https://last-raise.vercel.app) |
| Source Repository | [GitHub](https://github.com/mohd-shameem-s/Last-Raise) |
| Health Endpoint | [Application Health](https://last-raise.vercel.app/healthz) |
| Cloud Hosting | Vercel |
| Production Database | Neon PostgreSQL |
| Production Branch | main |
| Public Access | HTTPS |
| Releases | [GitHub Releases](https://github.com/mohd-shameem-s/Last-Raise/releases) |

The production environment uses Vercel and Neon PostgreSQL for
application hosting and persistent cloud storage.

Configure deployment environment variables privately using
the example environment file and deployment documentation.

Optional Google authentication requires a configured Web OAuth
client and authorized application origins.

Never commit actual environment files, database credentials,
session secrets or local database files to GitHub.

For optional Docker hosting, refer to the deployment guide.

---

## Install Last Raise as an App

Last Raise can be installed as a Progressive Web App on
compatible browsers and devices.

### Android

Open Last Raise in Chrome and select **Install app** or
**Add to Home screen** when available.

### Desktop

Open Last Raise in a compatible browser and select the available
application installation option.

### iOS

Open Last Raise in Safari, use the **Share** menu and select
**Add to Home Screen**.

Live multiplayer gameplay requires an active server connection.

---

## Testing

Install development dependencies:

```bash
python -m pip install -r requirements-dev.txt
```

### Application Build

```bash
npm run build
```

### Backend Testing

```bash
python -m pytest -q
```

### JavaScript Testing

```bash
node tests/audio.test.cjs
node tests/audio_preview.test.cjs
node tests/navigation.test.cjs
node tests/layout_refinement.test.cjs
```

### Integration Testing

Start a disposable local server before running:

```bash
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

Optional browser automation tests require Playwright and a compatible
Chromium browser:

```bash
python scripts/smoke_navigation.py http://127.0.0.1:8000
python scripts/smoke_last_raise.py http://127.0.0.1:8000
```

Integration tests create synthetic data. Use a disposable database
or dedicated test database branch.

### Validation Status

| Validation | Result |
| --- | --- |
| Backend Tests | 24/24 Passed |
| Application Build | Passed |
| Python Syntax | Passed |
| JavaScript Syntax | Passed |
| Audio Event Routing | Passed |
| Sound Preview Tests | Passed |
| Navigation Tests | Passed |
| Mobile Layout Checks | Passed |
| Intro Animation Replay Logic | Passed |
| Multiplayer Reaction Snapshot Handling | Passed |
| PWA Manifest Validation | Passed |
| Local Health Endpoint | v1.2.0 Verified |
| Git Diff Validation | Passed |

The backend test suite completed with one non-blocking dependency
deprecation warning.

---

## Project Structure

```text
Last-Raise/
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── docs/
│   ├── guides/
│   │   ├── DEPLOYMENT.md
│   │   ├── NEON_SETUP.md
│   │   ├── PERFORMANCE.md
│   │   └── RELEASE_CHECKLIST.md
│   ├── releases/
│   └── screenshots/
│       ├── 01-authentication.png
│       ├── 02-home.png
│       ├── 03-lobby.png
│       └── 04-live-auction.png
│
├── scripts/
│   ├── build.py
│   ├── smoke_cloud.py
│   ├── smoke_concurrency.py
│   ├── smoke_navigation.py
│   ├── smoke_presence.py
│   ├── smoke_last_raise.py
│   └── update_icons.py
│
├── static/
│   ├── avatars/
│   ├── index.html
│   ├── style.css
│   ├── ui.css
│   ├── arena.css
│   ├── navigation.css
│   ├── last-raise.css
│   ├── app.js
│   ├── audio.js
│   ├── navigation.js
│   ├── password.js
│   ├── v5.js
│   ├── last-raise.js
│   ├── last-raise-init.js
│   ├── last-raise-intro.mp3
│   ├── manifest.json
│   ├── sw.js
│   └── favicon.png
│
├── tests/
├── main.py
├── security.py
├── cloud_db.py
├── requirements.txt
├── requirements-dev.txt
├── package.json
├── package-lock.json
├── neon.ts
├── vercel.json
├── Dockerfile
├── compose.yaml
├── Caddyfile
├── .env.example
├── .gitignore
└── README.md
```

The structure highlights the main application components, testing
resources and organized documentation.

---

## Documentation

| Document | Description |
| --- | --- |
| [Deployment Guide](docs/guides/DEPLOYMENT.md) | Cloud and self-hosted deployment |
| [Neon Setup](docs/guides/NEON_SETUP.md) | PostgreSQL database configuration |
| [Performance Guide](docs/guides/PERFORMANCE.md) | Performance and resource optimization |
| [Release Checklist](docs/guides/RELEASE_CHECKLIST.md) | Release preparation and validation |
| [Layout Refinement](docs/releases/LAYOUT_REFINEMENT.md) | Desktop and mobile interface improvements |

---

## Security

Last Raise incorporates application-level security measures including:

- Password hashing and expiring session tokens.
- Password-protected private rooms.
- Server-side input and bidding validation.
- Host permission enforcement.
- Virtual wallet protection.
- Authentication and origin checks.
- Basic rate limiting.
- Security response headers.
- Private environment variable configuration.

HTTPS is required for public deployment.

Independent security auditing and large-scale load testing remain
future improvements.

---

## Current Limitations

- Live multiplayer gameplay requires an active server connection.
- Cloud database wake-up times may affect initial responsiveness.
- Hosting providers impose usage and resource limits.
- Audio, vibration and installation behavior vary between devices.
- Google Sign-In requires external OAuth configuration.
- Automatic host replacement and cross-device recovery can be improved.

---

## Future Roadmap

- [ ] Spectator mode
- [ ] Automatic bidding
- [ ] Mystery auctions
- [ ] Shared-wallet auctions
- [ ] Advanced cricket auction rules
- [ ] Player achievements and achievements badges
- [ ] Global leaderboards
- [ ] Reusable auction templates
- [ ] PDF and Excel report exports
- [ ] Account recovery
- [ ] Automatic host replacement
- [ ] Improved cross-device recovery
- [ ] Advanced scalability and load testing

---

## Release

### Last Raise v1.2.0 — The Auction Arena

This version includes competitive multiplayer gameplay, animated
introductions, live reactions, interactive countdowns, customizable
audio, responsive navigation and persistent cloud storage.

View available releases through
[GitHub Releases](https://github.com/mohd-shameem-s/Last-Raise/releases).

Future application updates follow semantic versioning.

---

## Contributions

Suggestions, enhancements, feature requests and bug reports
are welcome.

To contribute:

1. Fork the repository.
2. Create a feature branch.
3. Implement and test your changes.
4. Commit your changes.
5. Submit a pull request.

Report issues through
[GitHub Issues](https://github.com/mohd-shameem-s/Last-Raise/issues).

---

## Disclaimer

Last Raise is designed exclusively for entertainment, friendly
competition and educational purposes.

All currencies, wallets, items, bids and transactions are virtual.

No real-money payments, gambling or financial transactions
are supported.

---

## Developer

**Mohammed Shameem S**

[![GitHub](https://img.shields.io/badge/GitHub-mohd--shameem--s-181717?style=for-the-badge&logo=github)](https://github.com/mohd-shameem-s)

---

<div align="center">

<img src="static/favicon.png" alt="Last Raise" width="48">

### Last Raise

**The Auction Arena**

**One More Bid. One More Chance.**

Create • Connect • Compete • Win

[Play Now](https://last-raise.vercel.app) •
[Source Code](https://github.com/mohd-shameem-s/Last-Raise) •
[Releases](https://github.com/mohd-shameem-s/Last-Raise/releases)

If you enjoy Last Raise, consider giving the repository a ⭐.

**Virtual bids. Real excitement. No real money.**

© 2027 Last Raise

</div>