# Last Raise — Deployment Guide

**Bid Together. Win Together.**

Last Raise is a real-time multiplayer auction platform designed for entertainment, friendly competition and virtual-money bidding.

This document provides instructions for running Last Raise locally and deploying it to a public server.

## 1. Prerequisites

Before deploying Last Raise, ensure the following requirements are met:

- Docker and Docker Compose
- A Linux-based cloud server or VPS for public hosting
- A registered domain name for public access
- Internet connectivity
- Google OAuth Client ID (optional)

## 2. Local Deployment

Build the Docker image:

```bash
docker build -t last-raise .
```

Run the application:

```bash
docker run --rm -p 127.0.0.1:8000:8000 -v bidmate-data:/data last-raise
```

Open the application in your browser:

```text
http://localhost:8000
```

## 3. Public Deployment

Last Raise can be hosted on a cloud server using Docker Compose and Caddy as an HTTPS reverse proxy.

### Step 1 — Clone the Repository

Clone the Last Raise GitHub repository and navigate to the project directory.

```bash
git clone <repository-url>
cd Last-Raise
```

### Step 2 — Configure the Domain

- Register a domain name.
- Point the domain's DNS A record to the server's public IPv4 address.
- Configure an AAAA record if IPv6 is available.
- Allow incoming traffic on TCP ports 80 and 443.
- Keep the application port 8000 private.

### Step 3 — Configure Environment Variables

Create an environment configuration file:

```bash
cp .env.example .env
```

Configure the domain name and other environment variables using the provided template.

Set `BIDMATE_PUBLIC=1` only when HTTPS is enforced.

Do not include sensitive credentials or the `.env` file in the public GitHub repository.

### Step 4 — Build and Start the Application

```bash
docker compose up -d --build
```

Caddy automatically obtains and manages HTTPS certificates when the domain, DNS records and server ports are correctly configured.

### Step 5 — Access Last Raise

Open the configured domain in a web browser:

```text
https://your-domain.com
```

Share the application URL with friends to create rooms and participate in multiplayer auctions.

## 4. Google Sign-In Configuration

Google Sign-In is optional.

To enable Google authentication:

1. Create a project in Google Cloud Console.
2. Configure the OAuth consent screen.
3. Create an OAuth Client ID for a web application.
4. Add the application domain to Authorized JavaScript Origins.
5. Configure `GOOGLE_CLIENT_ID` in the environment file.
6. Restart the application.

Example authorized origin:

```text
https://your-domain.com
```

Users can also access Last Raise through the available account and guest authentication options.

## 5. Application Management

### Check Container Status

```bash
docker compose ps
```

### View Application Logs

```bash
docker compose logs -f
```

### Restart the Application

```bash
docker compose restart
```

### Stop the Application

```bash
docker compose down
```

### Update the Application

Back up the database before updating.

```bash
git pull
docker compose up -d --build
```

### Health Check

```text
https://your-domain.com/healthz
```

## 6. Database and Data Persistence

Last Raise uses SQLite for persistent application data.

Docker volumes are used to retain data across container restarts and application updates.

Recommended practices:

- Maintain regular database backups.
- Use SQLite's online backup mechanism or stop the application before copying the database.
- Verify database restoration procedures.
- Back up existing data before application updates.
- Avoid deleting persistent Docker volumes unintentionally.

## 7. Security Considerations

The following practices are recommended for public deployment:

- Enforce HTTPS for all public connections.
- Keep the internal application port private.
- Configure trusted reverse proxy addresses.
- Preserve the original Host header.
- Support WebSocket connections through the reverse proxy.
- Configure request body and connection limits.
- Protect environment variables and authentication credentials.
- Avoid logging URLs containing WebSocket authentication tokens.
- Monitor application logs and server activity.
- Keep system packages and dependencies updated.
- Perform regular security reviews and testing.

Last Raise includes session expiration, rate limiting, security headers and WebSocket origin validation.

An independent security review is recommended before unrestricted public access.

## 8. Application Architecture

Last Raise uses the following technologies:

- Python
- FastAPI
- SQLite
- HTML
- CSS
- JavaScript
- WebSockets
- Progressive Web App (PWA)
- Docker
- Caddy

The application currently operates using a single-worker architecture.

Auction timers, WebSocket connections and rate-limiting mechanisms are process-local. Do not configure multiple application workers or replicas without implementing shared state management.

Users sharing the same public IP address may also share IP-based rate limits.

## 9. Browser and Device Compatibility

Last Raise is designed to support:

- Desktop computers
- Laptops
- Smartphones
- Tablets
- Modern web browsers
- Progressive Web App installation

HTTPS is required for certain browser capabilities when accessing the application publicly.

Audio notifications, vibration, screen wake lock and PWA installation may vary depending on browser support and device permissions.

## 10. Pre-Launch Checklist

Before making Last Raise publicly available:

- [ ] Configure the production server.
- [ ] Configure the domain and DNS records.
- [ ] Enable and verify HTTPS.
- [ ] Configure environment variables.
- [ ] Verify database persistence.
- [ ] Test database backup and restoration.
- [ ] Test account and guest authentication.
- [ ] Configure Google Sign-In if required.
- [ ] Test room creation and joining.
- [ ] Test multiplayer auction functionality.
- [ ] Verify WebSocket connectivity.
- [ ] Test mobile and desktop responsiveness.
- [ ] Test simultaneous users and server performance.
- [ ] Verify audio and notification functionality.
- [ ] Perform security testing.
- [ ] Establish privacy and moderation policies.
- [ ] Verify application monitoring and logging.

## 11. Future Improvements

Potential improvements include:

- Automatic host failover
- Cross-device room recovery
- Distributed auction state management
- Advanced auction rules
- Spectator mode
- Player achievements
- PDF and Excel report exports
- Backend modularization
- Enhanced account recovery
- Improved scalability and monitoring

## 12. Disclaimer

Last Raise is intended exclusively for entertainment and virtual-money auctions.

The platform does not support real-money bidding, financial transactions or gambling.

All virtual currencies, auction items and bidding activities within the application are intended for recreational purposes.

Public deployment requires appropriate security testing, performance validation, privacy policies and server maintenance.

---

**Last Raise**

Bid Together. Win Together.
