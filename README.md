<div align="center">

<img src="static/favicon.png" alt="BidMate Logo" width="96">

# BidMate

### Bid Together. Win Together.

**Create a room. Invite your friends. Make your bid.**

![Version](https://img.shields.io/badge/Version-1.1.0-7658EE?style=flat-square)
![Status](https://img.shields.io/badge/Status-Live-brightgreen?style=flat-square)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-00E599?style=flat-square)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-23%20Passed-brightgreen?style=flat-square)
![PWA](https://img.shields.io/badge/PWA-Supported-5A0FC8?style=flat-square)

A lightweight, real-time multiplayer virtual auction platform built for
friends, strategy and friendly competition.

[![Play BidMate](https://img.shields.io/badge/PLAY_BIDMATE-7658EE?style=for-the-badge&logo=googlechrome&logoColor=white)](https://bidmate-beta.vercel.app)
[![GitHub Release](https://img.shields.io/badge/RELEASE-v1.1.0-24292E?style=for-the-badge&logo=github)](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.1.0)

**No real money. Just strategy, competition and fun.**

</div>

---

## About BidMate

BidMate brings the excitement of live auctions into a shared digital
space. Players can create private rooms, invite friends, build wishlists,
compete for items using virtual currencies and compare their results.

Whether it is an IPL-inspired auction or a casual bidding competition
with friends, BidMate provides an interactive, customizable and
competitive multiplayer experience.

The application is designed to remain lightweight, responsive and
accessible across desktop and mobile devices without requiring
heavy frontend frameworks.

### Inspiration

The idea for BidMate began after discovering a virtual auction game
through an Instagram reel and playing it with friends. Inspired further
by the excitement and bidding strategies of the IPL 2026 mini auction,
I decided to build my own multiplayer auction platform.

What started as a fun idea evolved into a full-stack application with
real-time gameplay, cloud storage and public deployment.

---

## Live Application

| Resource | Link |
| --- | --- |
| Play BidMate | [Launch Application](https://bidmate-beta.vercel.app) |
| Source Code | [GitHub Repository](https://github.com/mohd-shameem-s/BidMate) |
| Latest Release | [BidMate v1.1.0](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.1.0) |
| Application Health | [Health Endpoint](https://bidmate-beta.vercel.app/healthz) |
| Release History | [All Releases](https://github.com/mohd-shameem-s/BidMate/releases) |

BidMate is hosted on Vercel with Neon PostgreSQL for persistent
cloud storage.

---

## What's New in v1.1.0

The Navigation & Experience Update improves usability and responsive
navigation while preserving the existing gameplay features.

- Animated hamburger menu for desktop and mobile.
- Unified audio, account, history and installation settings.
- Matching light and dark violet themes.
- Persistent appearance and sound preferences.
- Cleaner authentication and home screens.
- Sound enabled by default for new users.
- Improved browser and mobile Back navigation.
- Return to Home functionality after auction completion.
- Homepage navigation through the BidMate logo.
- Confirmation before leaving active auctions or signing out.
- Improved keyboard accessibility and reduced-motion support.
- Improved PWA asset refresh behaviour.
- Copyright footer for 2027.
- Additional automated navigation tests.

No additional application runtime dependencies were introduced.

---

## Application Screenshots

The following screenshots represent the original v1.0.0 interface.
Version 1.1.0 retains the violet identity while introducing improved
navigation and light appearance.

### Authentication

Guest access, account registration, login and eight illustrated avatars.

<div align="center">
    <img src="docs/screenshots/01-authentication.png"
         alt="BidMate Authentication Screen"
         width="100%">
</div>

### Home Screen

Create private rooms, join friends and explore the gameplay guide.

<div align="center">
    <img src="docs/screenshots/02-home.png"
         alt="BidMate Home Screen"
         width="100%">
</div>

### Live Auction Arena

Real-time bidding controls, player information, virtual wallets
and live countdowns.

<div align="center">
    <img src="docs/screenshots/03-live-auction.png"
         alt="BidMate Live Auction Arena"
         width="100%">
</div>

---

## Key Features

| Feature | Description |
| --- | --- |
| Multiplayer | Live auctions for 2–8 players |
| Private Rooms | Invitation codes, shareable links and optional passwords |
| Direct Invitations | Join invited rooms directly after authentication |
| Auction Modes | Classic, Rapid, IPL-style and Custom |
| Auction Settings | Configurable budgets, currencies, timers and increments |
| Fair Bidding | Server-side validation and wallet protection |
| Shared Wishlist | Item management with duplicate prevention |
| Player Readiness | Readiness confirmation for all players |
| Player Presence | Online, reconnecting, offline and left status |
| Host Controls | Member management, host transfer, pause, resume and end auction |
| Authentication | Guest access, registration, login and optional Google Sign-In |
| Personalization | Illustrated avatars, team names, logos and colours |
| Audio and Haptics | Five sound themes, sound previews and vibration |
| Live Chat | Communication between room members |
| Results | Purchase comparison, spending statistics and CSV export |
| Auction History | Persistent records of completed auctions |
| Rematch | Player confirmation before starting another auction |
| Navigation | Animated side menu and improved Back/Home navigation |
| Appearance | Light and dark themes with animated violet backgrounds |
| Responsive UI | Desktop and mobile compatibility |
| PWA | Installable web application with custom BidMate icons |
| Cloud Storage | Neon PostgreSQL with local SQLite support |

---

## Auction Modes

| Mode | Default Timer | Experience |
| --- | --- | --- |
| Classic | 15 seconds | Traditional auction experience |
| Rapid | 8 seconds | Fast-paced bidding |
| IPL-style | 30 seconds | Cricket-inspired auctions |
| Custom | 5–60 seconds | Personalized auction settings |

All modes use virtual wallets. IPL-style auctions provide a
cricket-inspired experience without mandatory squad quota enforcement.

Timers and bid increments depend on the selected room configuration.

---

## How to Play

1. Continue as a guest, sign in or register.
2. Create a private room or join using an invitation code or link.
3. Select an auction mode and configure the virtual budget.
4. Add items to the shared wishlist.
5. Confirm readiness and wait for the host to start.
6. Place bids, manage your wallet and compete for items.
7. Review auction results, spending and remaining balances.
8. Request a rematch or return to the homepage.

### Auction Rules

- A room requires 2–8 players and at least one wishlist item.
- All participating players, including the host, must be ready.
- Players cannot bid beyond their available virtual balance.
- Bids must satisfy the configured minimum bid and increment.
- The highest bidder cannot pass or bid against themselves.
- Passing applies to the current item and round.
- Unsold items receive a second auction opportunity.
- Wallet balances carry over between rounds.
- Only authorized hosts can perform host-specific actions.

Auction state and bidding rules are validated by the backend.

---

## Navigation and Appearance

BidMate provides a responsive animated hamburger menu containing:

- Light and dark theme switch.
- Sound On/Off.
- Audio settings.
- Team style.
- Auction history.
- Edit team.
- Install app.
- Sign out.

Preferences are retained locally in the browser.

Completed auctions provide a Return to Home option. Clicking the
BidMate logo or using Back navigation also allows players to return
home from completed results without losing their auction history.

Leaving an active auction or signing out requires confirmation.

---

## Audio and Game Experience

BidMate includes five original sound themes:

| Sound Theme | Style |
| --- | --- |
| Neon Pulse | Modern electronic synth accents |
| Cyber Arena | Futuristic competitive game sounds |
| Royal Auction | Premium and refined sound effects |
| Arcade Rush | Energetic arcade-style feedback |
| Zen Flow | Soft and minimal audio feedback |

Audio settings include volume control, individual notification
categories, sound previews, countdown effects, victory celebrations,
chat notifications and mobile vibration.

Sound effects are generated using the Web Audio API without
requiring large audio downloads.

Playback and vibration depend on browser and device support.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Python, FastAPI, Pydantic |
| ASGI Server | Uvicorn |
| Production Database | Neon PostgreSQL |
| Local Database | SQLite |
| Database Driver | Psycopg |
| Communication | REST API, WebSockets and cloud synchronization |
| Authentication | Bearer Tokens, optional Google OAuth |
| Audio | Web Audio API |
| Navigation | Browser History API |
| Preferences | Browser Local Storage |
| Mobile Experience | Progressive Web App |
| Testing | pytest, HTTPX, Node.js |
| Browser Testing | Playwright, Chromium |
| Containerization | Docker, Docker Compose |
| Reverse Proxy | Caddy |
| Cloud Hosting | Vercel |
| Version Control | Git, GitHub |
| CI/CD | GitHub Actions, Vercel |

Playwright and Chromium are optional development testing tools.

---

## Application Architecture

```mermaid
flowchart TD
    A["Desktop Browser"] --> C["BidMate Frontend"]
    B["Mobile Browser / PWA"] --> C
    C --> M["Local UI Preferences"]
    C <-->|HTTPS / API / Live Updates| D["FastAPI Backend"]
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

## Performance Optimization

BidMate is designed to remain lightweight through:

- Native HTML, CSS and JavaScript without heavy frontend frameworks.
- Optimized database connections, queries and connection pooling.
- Efficient auction synchronization and countdown updates.
- Concurrent bidding protection.
- Reduced unnecessary frontend updates.
- CSS-based animations and lightweight image assets.
- Browser-generated sound effects.
- Locally stored appearance and audio preferences.
- Region-aware cloud deployment and asset cache revalidation.

Actual cloud response times depend on network latency,
database activity and hosting conditions.

---

## Getting Started

### Prerequisites

- Python 3.10 or later
- Git
- Modern web browser
- Node.js for build and JavaScript testing
- Docker (optional)

### 1. Clone the Repository

```bash
git clone https://github.com/mohd-shameem-s/BidMate.git
cd BidMate
```

### 2. Create a Virtual Environment

```bash
python -m venv .venv
```

Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Linux or macOS:

```bash
source .venv/bin/activate
```

### 3. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Start BidMate

```bash
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

### 5. Open the Application

Visit [http://localhost:8000](http://localhost:8000).

When PostgreSQL is not configured, BidMate supports local SQLite storage.

### Quick Start

Windows:

```powershell
.\run_windows.bat
```

Linux or macOS:

```bash
chmod +x run_lan.sh
./run_lan.sh
```

---

## Play with Friends

### Online

Open [BidMate](https://bidmate-beta.vercel.app), create an auction
room and share the invitation link with your friends.

No local server configuration is required when using the
public application.

### Local Network

Connect all players to the same trusted Wi-Fi network and start:

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

Share the host computer's local IP address.

Example:

```text
http://192.168.1.100:8000
```

Allow port 8000 through the local firewall if required.

Use separate devices or browser profiles for multiplayer testing.
Do not expose the local development server directly to the internet.

---

## Install BidMate as an App

BidMate supports installation as a Progressive Web App on
compatible devices and browsers.

| Platform | Installation |
| --- | --- |
| Android | Open in Chrome and select Install App or Add to Home Screen |
| Desktop | Use the browser or BidMate installation option |
| iOS | Open in Safari, select Share and Add to Home Screen |

Installation availability depends on browser and operating system
support.

Live multiplayer gameplay requires an active server connection.

---

## Database and Cloud Deployment

BidMate supports SQLite for local development and Neon PostgreSQL
for production storage.

| Component | Configuration |
| --- | --- |
| Application Hosting | Vercel |
| Production Database | Neon PostgreSQL |
| Local Database | SQLite |
| Source Repository | GitHub |
| Deployment Branch | main |
| Backend and Database Region | Singapore configuration |
| Public Access | HTTPS |
| Production Version | 1.1.0 |

### Environment Variables

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | PostgreSQL connection |
| BIDMATE_PUBLIC | Public deployment configuration |
| GOOGLE_CLIENT_ID | Optional Google authentication |
| BIDMATE_DB | Optional local SQLite database path |
| BIDMATE_TESTING | Isolated testing configuration |

Example production configuration:

```env
DATABASE_URL=your_postgresql_connection_string
BIDMATE_PUBLIC=1
```

Never commit actual database credentials or environment secrets.

### Production Health Check

[https://bidmate-beta.vercel.app/healthz](https://bidmate-beta.vercel.app/healthz)

Expected response:

```json
{
    "status": "ok",
    "version": "1.1.0"
}
```

### Google Sign-In

Google authentication is optional. Configure a Web OAuth Client ID,
authorized JavaScript origins and the `GOOGLE_CLIENT_ID` environment
variable for your deployment.

Availability depends on external OAuth configuration.

---

## Docker Deployment

Build the Docker image:

```bash
docker build -t bidmate .
```

Run the container:

```bash
docker run --rm -p 127.0.0.1:8000:8000 -v bidmate-data:/data bidmate
```

Alternatively, for a configured Docker Compose environment:

```bash
docker compose up -d --build
```

Refer to the [Deployment Guide](DEPLOYMENT.md) before exposing
a self-hosted instance publicly.

---

## Testing

Install development dependencies:

```bash
python -m pip install -r requirements-dev.txt
```

### Backend and Build Validation

```bash
python -m pytest -q
npm run build
```

### Audio and Navigation Tests

```bash
node tests/audio.test.cjs
node tests/audio_preview.test.cjs
node tests/navigation.test.cjs
```

### Integration Tests

Start a local application server connected to an isolated
test database before running:

```bash
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

### Optional Browser Testing

```bash
python -m pip install playwright
python -m playwright install chromium
python scripts/smoke_navigation.py http://127.0.0.1:8000
```

Integration and browser tests create synthetic room and player data.
Use an isolated database instead of production data.

### Validation Status

| Validation | Result |
| --- | --- |
| Backend automated tests | 23 passed |
| Application build | Passed |
| Python and JavaScript syntax | Passed |
| Audio routing and previews | Passed |
| Navigation regression tests | Passed |
| Multiplayer integration | Passed |
| Eight-player concurrency tests | Passed |
| Player departure and rematch tests | Passed |
| Desktop Chromium testing | Passed |
| Mobile Chromium viewport testing | Passed |
| Manual device and incognito testing | Completed |
| Neon integration | Previously validated |
| Production deployment | Successful |
| Production health endpoint | Verified as v1.1.0 |

The v1.1.0 automated integration tests were performed against an
isolated local database. Comprehensive production load testing
and independent security auditing remain future improvements.

---

## Project Structure

```text
BidMate/
├── .github/
│   └── workflows/
├── docs/
│   └── screenshots/
├── scripts/
│   ├── build.py
│   ├── smoke_cloud.py
│   ├── smoke_concurrency.py
│   ├── smoke_presence.py
│   ├── smoke_navigation.py
│   └── update_icons.py
├── static/
│   ├── avatars/
│   ├── index.html
│   ├── style.css
│   ├── ui.css
│   ├── arena.css
│   ├── navigation.css
│   ├── app.js
│   ├── audio.js
│   ├── v5.js
│   ├── navigation.js
│   ├── password.js
│   ├── manifest.json
│   ├── sw.js
│   └── favicon.png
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
├── DEPLOYMENT.md
├── NEON_SETUP.md
├── PERFORMANCE.md
├── RELEASE_CHECKLIST.md
├── NAVIGATION_UPDATE.md
└── README.md
```

The structure represents the main project files and directories.

---

## Continuous Integration and Deployment

BidMate uses GitHub Actions for automated validation and Vercel
for production deployment.

```mermaid
flowchart LR
    A["Development"] --> B["Feature Branch"]
    B --> C["Pull Request"]
    C --> D["Automated Checks"]
    D --> E["Merge into Main"]
    E --> F["Vercel Deployment"]
    F --> G["Production Verification"]
    G --> H["GitHub Release"]
```

Updates merged into the production branch trigger the configured
Vercel deployment workflow.

---

## Security

BidMate includes application-level security measures such as:

- Password hashing and private session tokens.
- Password-protected rooms.
- Server-side input and bidding validation.
- Host permission and wallet protection.
- WebSocket authentication and origin validation.
- Basic rate limiting and security response headers.
- Secure environment variable configuration.

The production website uses HTTPS.

Database credentials, environment files and development secrets
must not be included in public repositories.

---

## Current Limitations

- An active internet or local network connection is required.
- Cloud database wake-up and network latency may affect responsiveness.
- Hosting services are subject to usage and resource limits.
- Audio, vibration and PWA behaviour vary across browsers.
- Google Sign-In requires external configuration.
- Automatic host replacement and cross-device recovery can be improved.
- Large-scale production load testing remains a future goal.

---

## Future Roadmap

- [ ] Spectator mode and automatic bidding
- [ ] Mystery and shared-wallet auctions
- [ ] Advanced IPL squad rules
- [ ] Player achievements and global leaderboards
- [ ] Private wishlists and reusable auction templates
- [ ] PDF and Excel report exports
- [ ] Account recovery and cross-device session recovery
- [ ] Improved automatic host replacement
- [ ] Distributed architecture and scalability
- [ ] Comprehensive security and production load testing

Future updates will prioritize user feedback, stability,
accessibility and performance.

---

## Documentation

| Document | Description |
| --- | --- |
| [Deployment Guide](DEPLOYMENT.md) | Hosting and deployment instructions |
| [Neon Setup Guide](NEON_SETUP.md) | Cloud database configuration |
| [Performance Guide](PERFORMANCE.md) | Performance and optimization practices |
| [Release Checklist](RELEASE_CHECKLIST.md) | Release validation requirements |
| [Navigation Update](NAVIGATION_UPDATE.md) | v1.1.0 improvements and verification |

---

## Releases

| Version | Description | Status |
| --- | --- | --- |
| [v1.1.0](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.1.0) | Navigation & Experience Update | Latest |
| [v1.0.0](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.0.0) | First Official Public Release | Previous |

### v1.1.0 — Navigation & Experience Update

Animated navigation menu, light and dark themes, improved mobile
Back navigation, Return to Home functionality, saved preferences,
accessibility improvements and additional automated testing.

### v1.0.0 — First Official Public Release

Multiplayer gameplay, customizable auction modes, wishlists,
authentication, violet arena interface, modern sound themes,
PWA support, cloud database integration and public hosting.

[View Full Changelog](https://github.com/mohd-shameem-s/BidMate/compare/v1.0.0...v1.1.0)

BidMate follows Semantic Versioning for major changes,
backward-compatible features and bug fixes.

---

## Contributions

Suggestions, enhancements, feature requests and bug reports
are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement and test your changes.
4. Commit and push your changes.
5. Submit a pull request.

For bugs and suggestions, visit
[GitHub Issues](https://github.com/mohd-shameem-s/BidMate/issues).

---

## Disclaimer

BidMate is intended exclusively for entertainment, friendly
competition and educational purposes.

All currencies, wallets, bids, items and transactions are virtual.
No real-money payments, gambling or financial transactions
are supported.

BidMate is an independent project and is not affiliated with
or endorsed by the Indian Premier League.

---

## Developer

**Mohammed Shameem S**

An independently developed personal full-stack project exploring
web development, real-time communication, database integration,
automated testing and cloud deployment.

[![GitHub](https://img.shields.io/badge/GitHub-mohd--shameem--s-181717?style=for-the-badge&logo=github)](https://github.com/mohd-shameem-s)

---

<div align="center">

<img src="static/favicon.png" alt="BidMate" width="48">

### BidMate

**Bid Together. Win Together.**

Create • Connect • Bid • Win

[Play Now](https://bidmate-beta.vercel.app) •
[Source Code](https://github.com/mohd-shameem-s/BidMate) •
[Latest Release](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.1.0)

If you enjoy BidMate, consider giving the repository a star.

**Version 1.1.0 | Navigation & Experience Update**

© 2027 BidMate. All rights reserved.

</div>