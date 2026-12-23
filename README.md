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

A lightweight, real-time multiplayer virtual auction platform built for friends, strategy and friendly competition.

[![Play BidMate](https://img.shields.io/badge/PLAY_BIDMATE-7658EE?style=for-the-badge&logo=googlechrome&logoColor=white)](https://bidmate-beta.vercel.app)
[![GitHub Release](https://img.shields.io/badge/RELEASE-v1.0.0-24292E?style=for-the-badge&logo=github)](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.0.0)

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

---

## Live Application

| Resource | Link |
| --- | --- |
| Play BidMate | [Launch Application](https://bidmate-beta.vercel.app) |
| GitHub Repository | [View Source Code](https://github.com/mohd-shameem-s/BidMate) |
| Official Release | [BidMate v1.0.0](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.0.0) |
| Application Health | [Health Endpoint](https://bidmate-beta.vercel.app/healthz) |

BidMate is hosted on Vercel with Neon PostgreSQL as its cloud database.

---

## Application Screenshots

These screenshots show the original v1.0.0 release; v1.1.0 adds the navigation drawer and light appearance.

### Authentication

Guest access, account registration, login and eight illustrated avatars,
presented through a compact violet-themed interface.

<div align="center">
    <img src="docs/screenshots/01-authentication.png"
         alt="BidMate Authentication Screen"
         width="100%">
</div>

### Home Screen

Create private rooms, join friends and explore the interactive gameplay
guide.

<div align="center">
    <img src="docs/screenshots/02-home.png"
         alt="BidMate Home Screen"
         width="100%">
</div>

### Live Auction Arena

A compact multiplayer auction interface featuring bidding controls,
player information, virtual wallets and live countdowns.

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
| Player Readiness | Readiness confirmation for all players, including the host |
| Player Presence | Connection, disconnection and room participation status |
| Host Controls | Member management, readiness requests, pause and resume |
| End Auction | Host-controlled early auction termination |
| Authentication | Guest access, registration, login and optional Google Sign-In |
| Personalization | Eight illustrated avatars, team names, logos and colours |
| Audio | Five customizable sound themes and individual sound previews |
| Haptics | Mobile vibration on supported devices |
| Live Chat | Communication between room members |
| Results | Purchase comparison, spending statistics and CSV export |
| Auction History | Persistent records of previous auctions |
| Rematch | Player confirmation before starting another auction |
| Responsive UI | Desktop and mobile layouts |
| Animated Background | Violet gradients, subtle grids and moving particles |
| PWA | Installable web application with a custom BidMate icon |
| Cloud Storage | Persistent PostgreSQL database with SQLite support |

---

## Auction Modes

| Mode | Default Timer | Experience |
| --- | --- | --- |
| Classic | 15 seconds | Traditional auction experience |
| Rapid | 8 seconds | Fast-paced bidding and quick decisions |
| IPL-style | 30 seconds | Cricket-inspired auction experience |
| Custom | 5–60 seconds | Configurable auction settings |

All modes use virtual wallets. IPL-style auctions provide a
cricket-inspired experience without mandatory squad quota enforcement.

The effective auction timer and bid increment depend on the room
configuration.

---

## How to Play

### 1. Enter BidMate

- Continue as a guest.
- Sign in to an existing account.
- Register a new account.
- Choose an illustrated avatar and optional team name.

### 2. Create or Join a Room

- Select an auction mode.
- Configure the starting budget and bidding settings.
- Create a private room.
- Share the invitation code or invitation link with friends.

Invited players can authenticate and enter the corresponding room
without manually entering the invitation code.

### 3. Build the Wishlist

Add items with the following information:

- Item name
- Minimum bid
- Category
- Optional description
- Optional image URL

### 4. Confirm Readiness

Every participating player, including the host, must confirm readiness.

The host can monitor player readiness before starting the auction.

### 5. Start Bidding

- Place bids using virtual currency.
- Monitor the countdown.
- Manage available wallet balances.
- Pass on unwanted items.
- Compete with other players.

### 6. Review Results

At the end of the auction, players can review:

- Items won
- Winning bid amounts
- Total spending
- Remaining balance
- Player comparison
- Auction history

### 7. Play Again

Request a rematch and confirm which players are participating in the
next auction.

---

## Auction Rules

- A room requires at least two players.
- At least one wishlist item is required to start.
- All participating players, including the host, must be ready.
- Players cannot bid beyond their available virtual balance.
- Bids must satisfy the configured minimum bid and increment.
- The current highest bidder cannot pass or bid against themselves.
- Passing applies to the current item and round.
- Unsold items receive a second auction opportunity.
- Wallet balances carry over between auction rounds.
- Only authorized hosts can perform host-specific actions.
- The host can end an active auction and move to the results screen.

Bidding and auction state are validated by the backend.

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

Audio settings include:

- Master volume control
- Global sound toggle
- Individual sound categories
- Sound previews
- Auction notifications
- Countdown effects
- Victory celebrations
- Wishlist notifications
- Chat sounds
- Connection alerts
- Button feedback
- Mobile vibration

Sound effects are generated using the Web Audio API, keeping the
application lightweight without requiring large audio downloads.

Playback and vibration depend on browser and device support.

---

## User Interface

BidMate defaults to dark violet and includes a matching light appearance, with:

- Animated gradient backgrounds
- Lightweight moving particles
- Subtle grid patterns
- Smooth micro-interactions
- Illustrated avatars
- Responsive authentication screens
- Compact live auction layouts
- Interactive welcome notifications
- Reduced-motion accessibility support
- Responsive animated side menu with audio, history, account and install controls
- Saved light/dark appearance and sound preferences
- Return to Home from results, brand navigation, and browser/PWA Back handling

The frontend is built with native HTML, CSS and JavaScript without
requiring a large JavaScript UI framework.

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
| Mobile Experience | Progressive Web App |
| Testing | pytest, HTTPX, Node.js |
| Containerization | Docker, Docker Compose |
| Reverse Proxy | Caddy |
| Cloud Hosting | Vercel |
| Version Control | Git, GitHub |
| CI/CD | GitHub Actions, Vercel deployments |

---

## Application Architecture

```mermaid
flowchart TD
    A["Desktop Browser"] --> C["BidMate Frontend"]
    B["Mobile Browser / PWA"] --> C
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

BidMate includes several optimizations intended to maintain
responsive gameplay:

- Lightweight frontend architecture
- Optimized database connections and queries
- PostgreSQL connection pooling
- Region-aware cloud deployment
- Improved auction state synchronization
- Efficient countdown updates
- Concurrent bidding protection
- Reduced unnecessary frontend updates
- CSS-based animations
- Lightweight PNG image assets
- Browser-based sound generation

Cloud response times can vary depending on network latency,
database activity and hosting conditions.

---

## Getting Started

### Prerequisites

- Python 3.10 or later
- Git
- Modern web browser
- Node.js for JavaScript and build checks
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

Activate on Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Activate on Linux or macOS:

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

Visit:

[http://localhost:8000](http://localhost:8000)

When a PostgreSQL connection is not configured, BidMate supports
local SQLite storage.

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

## Database Configuration

### SQLite

SQLite is available for local development and testing without
requiring a separate database server.

### Neon PostgreSQL

The production application uses Neon PostgreSQL for persistent
cloud storage.

Configure the following environment variable with your own
PostgreSQL connection string:

```env
DATABASE_URL=your_postgresql_connection_string
```

Use a local environment file or the hosting provider's secure
environment variable settings.

Never commit actual database credentials or session secrets to
GitHub.

For more information, refer to the
[Neon Setup Guide](NEON_SETUP.md).

---

## Cloud Deployment

### Production Environment

| Component | Service |
| --- | --- |
| Application Hosting | Vercel |
| Cloud Database | Neon PostgreSQL |
| Source Repository | GitHub |
| Deployment Branch | main |
| Backend and Database Region | Singapore configuration |
| Public Access | HTTPS |

The production deployment is connected to the GitHub repository.
Updates merged into the production branch trigger the configured
Vercel deployment workflow.

### Environment Variables

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | PostgreSQL database connection |
| BIDMATE_PUBLIC | Enable public deployment configuration |
| GOOGLE_CLIENT_ID | Optional Google authentication |

Example public deployment configuration:

```env
DATABASE_URL=your_postgresql_connection_string
BIDMATE_PUBLIC=1
```

Always configure production credentials privately through the
hosting dashboard.

For additional instructions, refer to:

- [Deployment Guide](DEPLOYMENT.md)
- [Neon Setup Guide](NEON_SETUP.md)
- [Performance Guide](PERFORMANCE.md)
- [Release Checklist](RELEASE_CHECKLIST.md)

---

## Docker Deployment

BidMate also includes Docker and Caddy configuration for
self-hosted environments.

Build the Docker image:

```bash
docker build -t bidmate .
```

Run the container:

```bash
docker run --rm -p 127.0.0.1:8000:8000 -v bidmate-data:/data bidmate
```

Open:

[http://localhost:8000](http://localhost:8000)

For a configured Docker Compose environment:

```bash
docker compose up -d --build
```

Refer to the deployment documentation before exposing a
self-hosted instance to the public internet.

---

## Play with Friends

### Online

1. Open [BidMate](https://bidmate-beta.vercel.app).
2. Create an auction room.
3. Copy the invitation link.
4. Share the link with your friends.
5. Wait for all players to confirm readiness.
6. Start the auction.

### Local Network

1. Connect all players to the same trusted Wi-Fi network.
2. Start the server using:

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

3. Find the host computer's local IP address.
4. Allow port 8000 through the local firewall if required.
5. Share the local application address.

Example:

```text
http://192.168.1.100:8000
```

Do not expose the local development server directly to the
public internet.

---

## Install BidMate as an App

BidMate supports installation as a Progressive Web App on
compatible browsers and devices.

### Android

1. Open BidMate in Chrome.
2. Open the browser menu.
3. Select Install app or Add to Home screen.
4. Launch BidMate using the application icon.

### Desktop

Open BidMate in a compatible browser and select the installation
option when available.

### iOS

Open BidMate in Safari, use the Share menu and select
Add to Home Screen when available.

Live multiplayer gameplay requires an active server connection.

---

## Google Sign-In

Google authentication is an optional integration.

To configure Google Sign-In for your own deployment:

1. Create a project in Google Cloud Console.
2. Configure the OAuth consent screen.
3. Create a Web application OAuth Client ID.
4. Configure authorized JavaScript origins.
5. Set the GOOGLE_CLIENT_ID environment variable.
6. Restart or redeploy the application.

Example development origins:

```text
http://localhost:8000
https://your-domain.com
```

Google Sign-In availability depends on external OAuth configuration.

---

## Testing

Install development dependencies:

```bash
python -m pip install -r requirements-dev.txt
```

### Backend Tests

```bash
python -m pytest -q
```

### Build Validation

```bash
npm run build
```

### JavaScript Audio Tests

```bash
node tests/audio.test.cjs
node tests/audio_preview.test.cjs
node tests/navigation.test.cjs
```

### Python Syntax Validation

```bash
python -m py_compile main.py security.py cloud_db.py
```

### JavaScript Syntax Validation

```bash
node --check static/app.js
node --check static/audio.js
node --check static/v5.js
node --check static/password.js
node --check static/sw.js
node --check static/navigation.js
```

### Local Integration Testing

Start the application before executing the following commands:

```bash
python scripts/smoke_cloud.py http://127.0.0.1:8000
python scripts/smoke_concurrency.py http://127.0.0.1:8000
python scripts/smoke_presence.py http://127.0.0.1:8000
```

For production testing, replace the local URL with the authorized
deployment URL.

Smoke tests create synthetic room and player data.

### Validation Status

| Validation | Result |
| --- | --- |
| Backend unit and integration tests | Passed during development |
| Python syntax validation | Passed |
| JavaScript syntax validation | Passed |
| Audio event routing | Passed during development |
| Cloud database integration | Passed |
| Concurrent bidding | Passed against the local server with cloud storage |
| Desktop gameplay | Manually tested |
| Mobile gameplay | Manually tested |
| Production deployment | Successful |
| Production health endpoint | Verified |

The v1.1.0 source update adds automated navigation tests. See [Navigation Update](NAVIGATION_UPDATE.md) for its scope, verification and deployment instructions. The live URL and published release link refer to the existing production release until v1.1.0 is deployed.

Comprehensive production load testing and independent security
auditing remain future improvements.

---

## Project Structure

```text
BidMate/
├── .github/
├── docs/
│   └── screenshots/
│       ├── 01-authentication.png
│       ├── 02-home.png
│       └── 03-live-auction.png
├── scripts/
│   ├── build.py
│   ├── smoke_cloud.py
│   ├── smoke_concurrency.py
│   ├── smoke_presence.py
│   └── update_icons.py
├── static/
│   ├── avatars/
│   ├── index.html
│   ├── style.css
│   ├── ui.css
│   ├── arena.css
│   ├── app.js
│   ├── audio.js
│   ├── v5.js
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
├── DEPLOYMENT.md
├── NEON_SETUP.md
├── PERFORMANCE.md
├── RELEASE_CHECKLIST.md
└── README.md
```

---

## Security

BidMate includes application-level security measures such as:

- Password hashing
- Private session tokens
- Optional password-protected rooms
- Server-side input validation
- Host permission checks
- Wallet and bidding validation
- WebSocket authentication
- Origin validation
- Basic rate limiting
- Security response headers
- Secure environment variable configuration

The production website uses HTTPS.

Database credentials, environment files and local development
secrets must not be included in public repositories.

---

## Current Limitations

- An active internet or local network connection is required.
- Cloud database wake-up and network latency may affect responsiveness.
- Free hosting services are subject to usage and resource limits.
- Audio and vibration behavior may vary across browsers.
- Google Sign-In requires external configuration.
- Automatic host replacement and cross-device recovery can be improved.
- Large-scale concurrent multiplayer testing remains a future goal.

---

## Future Roadmap

- [ ] Spectator mode
- [ ] Automatic bidding
- [ ] Mystery auctions
- [ ] Shared-wallet auctions
- [ ] Advanced IPL squad rules
- [ ] Player achievements and badges
- [ ] Global leaderboards
- [ ] Private wishlists
- [ ] Reusable auction templates
- [ ] PDF and Excel reports
- [ ] Account recovery
- [ ] Automatic host replacement
- [ ] Improved cross-device session recovery
- [ ] Distributed architecture
- [ ] Advanced scalability and load testing

---

## Releases

| Version | Release |
| --- | --- |
| v1.1.0 | Navigation, appearance and mobile Back improvements (source update) |
| v1.0.0 | First Official Public Release |

The first official release includes multiplayer gameplay,
the violet arena interface, modern sound themes, cloud database
integration and public hosting.

View all releases:

[GitHub Releases](https://github.com/mohd-shameem-s/BidMate/releases)

Future versions will follow semantic versioning:

- Patch releases for bug fixes and compatible corrections.
- Minor releases for backward-compatible features.
- Major releases for incompatible changes.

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

For bugs and feature requests, visit:

[GitHub Issues](https://github.com/mohd-shameem-s/BidMate/issues)

---

## Disclaimer

BidMate is intended exclusively for entertainment, friendly
competition and educational purposes.

All currencies, wallets, bids, items and transactions are virtual.

No real-money payments, gambling or financial transactions
are supported.

---

## Developer

**Mohammed Shameem S**

[![GitHub](https://img.shields.io/badge/GitHub-mohd--shameem--s-181717?style=for-the-badge&logo=github)](https://github.com/mohd-shameem-s)

---

<div align="center">

<img src="static/favicon.png" alt="BidMate" width="48">

### BidMate

**Bid Together. Win Together.**

Create • Connect • Bid • Win

[Play Now](https://bidmate-beta.vercel.app) •
[Source Code](https://github.com/mohd-shameem-s/BidMate) •
[Official Release](https://github.com/mohd-shameem-s/BidMate/releases/tag/v1.0.0)

If you enjoy BidMate, consider giving the repository a star.

**Version 1.1.0 | Navigation & Experience Update**

</div>
