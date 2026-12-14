
<div align="center">

# 🔨 BidMate

### Bid Together. Win Together.

**Create a room. Invite your friends. Make your bid.**

![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Tests](https://img.shields.io/badge/Tests-11%20Passed-brightgreen?style=flat-square)

A real-time multiplayer virtual auction platform built for friends, strategy and friendly competition.

</div>

---

## About BidMate

BidMate brings the excitement of live auctions into a shared digital space. Players can create private rooms, build wishlists, compete for items using virtual currencies and compare their results.

Whether it's an IPL-inspired auction or a casual bidding competition with friends, BidMate makes the experience interactive, customizable and fun.

**No real money. Just strategy, competition and fun.**

## ✨ Key Features

| Feature | Description |
| --- | --- |
| Multiplayer | Real-time auctions for 2–8 players |
| Private Rooms | Invitation codes and optional passwords |
| Auction Controls | Custom budgets, currencies, timers and bid increments |
| Smart Bidding | Countdown reset, fair bidding and wallet validation |
| Wishlist | Shared items with duplicate prevention |
| Host Controls | Readiness requests, member management, pause and resume |
| Personalization | Avatars, team names, logos and colours |
| Authentication | Guest access, signup, login and optional Google Sign-In |
| Audio & Haptics | Custom sound themes, volume and event notifications |
| Live Chat | Real-time communication between players |
| Results | Purchase comparison, spending reports and CSV export |
| Rematch | Play again with the same members and wishlist |
| Responsive Design | Mobile and desktop support with light and dark themes |
| PWA | Installable web application on supported devices |

## 🎯 Auction Modes

| Mode | Default Timer | Experience |
| --- | --- | --- |
| Classic | 15 seconds | Traditional auction experience |
| Rapid | 8 seconds | Quick decisions and fast bidding |
| IPL-style | 30 seconds | Cricket-inspired auctions |
| Custom | 5–60 seconds | Play with your own settings |

All modes use individual virtual wallets. IPL-style auctions do not currently enforce squad quotas.

## 🎮 How to Play

1. Sign in, register or continue as a guest.
2. Create a room or join using an invitation code.
3. Choose your auction mode, currency and budget.
4. Add items to the shared wishlist.
5. Mark yourself ready and wait for the host.
6. Place bids, manage your wallet and compete for items.
7. Review the results or start a rematch.

### Auction Rules

- A room requires at least two players and one wishlist item.
- Non-host players must mark themselves ready before starting.
- Players cannot bid beyond their available balance.
- Each accepted bid resets the timer unless the item is immediately sold.
- The highest bidder cannot pass or bid again until outbid.
- Passing applies only to the current item and round.
- Unsold items return for a second round.
- Wallet balances carry over between rounds.

## 🛠️ Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, FastAPI, Pydantic |
| Database | SQLite |
| Real-time Communication | WebSockets |
| Authentication | Bearer Tokens, Google OAuth |
| Audio | Web Audio API |
| Testing | pytest, HTTPX, Node.js |
| Deployment | Docker, Docker Compose, Caddy |
| Version Control | Git, GitHub |

---

## 🚀 Getting Started

### Prerequisites

- Python 3.10 or later
- Git
- Modern web browser
- Node.js (optional, for JavaScript testing)
- Docker (optional, for deployment)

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
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

### 5. Open in Your Browser

Visit [http://localhost:8000](http://localhost:8000).

The SQLite database is created automatically.

### Quick Start

**Windows**

```powershell
.\run_windows.bat
```

**Linux / macOS**

```bash
chmod +x run_lan.sh
./run_lan.sh
```

## 🌐 Play with Friends

To play over a trusted local network:

1. Start BidMate on the host computer.
2. Connect all players to the same Wi-Fi network.
3. Find the host computer's local IP address.
4. Allow port `8000` through the firewall if required.
5. Share the application address with your friends.

Example:

```text
http://192.168.1.100:8000
```

Each player should use a separate device or browser profile.

Do not expose the development server directly to the public internet.

## 🔐 Google Sign-In (Optional)

BidMate supports Google authentication using a Web OAuth Client ID.

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project and configure the OAuth consent screen.
3. Create a Web application OAuth Client ID.
4. Add your authorized JavaScript origins.

Example origins:

```text
http://localhost:8000
https://your-domain.com
```

Set the Client ID before starting the application.

**Windows PowerShell**

```powershell
$env:GOOGLE_CLIENT_ID="YOUR_CLIENT_ID.apps.googleusercontent.com"
```

**Linux / macOS**

```bash
export GOOGLE_CLIENT_ID="YOUR_CLIENT_ID.apps.googleusercontent.com"
```

Restart BidMate after configuration. A client secret is not required for this authentication flow.

Google Sign-In may not work reliably over private LAN HTTP addresses. Use HTTPS for public access.

## 🔊 Audio & App Experience

Enable sound and open Audio Settings to choose from four audio themes:

- Arcade Gaming
- Classic Auction
- Premium Chimes
- Minimal Notifications

Customize volume and notification categories according to your preference.

BidMate can also be installed as a Progressive Web App (PWA) using HTTPS or localhost on supported browsers.

Live gameplay requires an active server connection. Audio playback and vibration depend on browser and device support.

---

## 🐳 Deployment

BidMate includes Docker and Caddy configuration for HTTPS-enabled hosting.

### Run with Docker

```bash
docker build -t bidmate .
```

```bash
docker run --rm -p 127.0.0.1:8000:8000 -v bidmate-data:/data bidmate
```

Open [http://localhost:8000](http://localhost:8000).

### Public Hosting

Configure the domain, DNS records and environment variables before starting Docker Compose.

```bash
docker compose up -d --build
```

Refer to the [Deployment Guide](DEPLOYMENT.md) for complete hosting instructions, environment configuration, HTTPS and database backups.

## 🧪 Testing

Install the tested development dependencies:

```bash
python -m pip install pytest==8.3.5 httpx==0.28.1 pluggy==1.5.0
```

Run backend tests:

```bash
python -m pytest -q
```

Run audio event tests:

```bash
node tests/audio.test.cjs
```

Validate Python syntax:

```bash
python -m py_compile main.py security.py
```

Validate JavaScript syntax:

```bash
node --check static/app.js
node --check static/audio.js
node --check static/v5.js
node --check static/password.js
node --check static/sw.js
```

### Validation Status

| Validation | Result |
| --- | --- |
| Backend Tests | 11/11 Passed |
| Python Syntax | Passed |
| JavaScript Syntax | Passed |
| Audio Event Routing | Passed |

Backend tests passed with one dependency deprecation warning.

## 🛡️ Security

BidMate includes:

- Password hashing and private session tokens.
- Password-protected rooms.
- Server-side bidding and host permission validation.
- WebSocket authentication and origin validation.
- Session expiration and basic rate limiting.
- Security response headers.

Account and player sessions expire after seven days. Lobby invitation codes expire after 24 hours.

HTTPS is required for public deployment.

## 📌 Current Limitations

- Single server worker architecture.
- Active server connection required for gameplay.
- No automatic host replacement or cross-device room recovery.
- Google Sign-In requires external configuration.
- Full browser, device, security and production load testing are pending.

## 🗺️ Future Plans

- [ ] Spectator mode and automatic bidding
- [ ] Mystery and shared-wallet auctions
- [ ] Advanced IPL auction rules
- [ ] Player achievements and badges
- [ ] Private wishlists and auction templates
- [ ] PDF and Excel report exports
- [ ] Account recovery and automatic host replacement
- [ ] Cross-device session recovery
- [ ] Distributed architecture and improved scalability
- [ ] Public cloud deployment

## 🤝 Contributions

Suggestions, feature requests and bug reports are welcome.

Fork the repository, create a feature branch, make your changes, run the tests and submit a pull request.

## Disclaimer

BidMate is intended solely for entertainment and friendly competition. All currencies, wallets, items and transactions are virtual. No real-money payments or gambling are supported.

## 👨‍💻 Developer

**Mohammed Shameem S**

[![GitHub](https://img.shields.io/badge/GitHub-mohd--shameem--s-181717?style=flat-square&logo=github)](https://github.com/mohd-shameem-s)

---

<div align="center">

### 🔨 BidMate

**Bid Together. Win Together.**

Create • Connect • Bid • Win

If you like this project, consider giving it a ⭐

</div>
