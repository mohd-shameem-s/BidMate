import os, asyncio, random, secrets, string, sqlite3, hashlib, hmac
from contextlib import contextmanager, asynccontextmanager
from functools import wraps
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Header, Depends, Request, Response
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE = Path(__file__).parent
if os.getenv("BIDMATE_TESTING") != "1":
    from dotenv import load_dotenv
    load_dotenv(BASE / ".env.local")
    load_dotenv(BASE / ".env")
DATABASE_URL = "" if os.getenv("BIDMATE_TESTING") == "1" else os.getenv("DATABASE_URL", "").strip()
if os.getenv("VERCEL") == "1" and not DATABASE_URL and os.getenv("BIDMATE_TESTING") != "1":
    raise RuntimeError("Set DATABASE_URL before deploying Last Raise to Vercel.")
DB = Path(os.getenv("BIDMATE_DB", str(BASE / "bidmate.db")))
@asynccontextmanager
async def lifespan(app):
    await resume_live_auctions()
    try:
        yield
    finally:
        tasks = list(timers.values())
        for task in tasks:
            task.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions = True)
        timers.clear()
        connections.clear()
        if DATABASE_URL:
            from cloud_db import close_postgres_pools
            close_postgres_pools()

app = FastAPI(title = "Last Raise", version = "1.2.1", lifespan = lifespan, docs_url = None if os.getenv("BIDMATE_PUBLIC") == "1" else "/docs", redoc_url = None if os.getenv("BIDMATE_PUBLIC") == "1" else "/redoc", openapi_url = None if os.getenv("BIDMATE_PUBLIC") == "1" else "/openapi.json")
from security import security_middleware
app.middleware("http")(security_middleware)
app.mount("/static", StaticFiles(directory = BASE / "static"), name = "static")
START_DELAY_SECONDS = 5
REACTION_EMOJIS = frozenset(("❤️", "🔥", "😂", "😎", "😭", "😮"))
connections: dict[str, set[WebSocket]] = {}
timers: dict[str, asyncio.Task] = {}


@contextmanager
def db(room=None, *, readonly=False, changed=False):
    if DATABASE_URL:
        from cloud_db import postgres_db
        with postgres_db(DATABASE_URL, room, readonly=readonly) as conn:
            yield conn
            if changed:
                conn.execute("UPDATE rooms SET revision=revision+1 WHERE code=?", (room.upper(),))
        return
    conn = sqlite3.connect(DB, timeout = 10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA busy_timeout=10000")
    conn.execute("BEGIN IMMEDIATE")
    try:
        yield conn
        if changed:
            conn.execute("UPDATE rooms SET revision=revision+1 WHERE code=?", (room.upper(),))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db():
    if DATABASE_URL:
        from cloud_db import init_postgres
        init_postgres(DATABASE_URL)
        return
    with db() as c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS rooms(
          code TEXT PRIMARY KEY, host_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'lobby',
          starting_coins INTEGER NOT NULL DEFAULT 1000, bid_increment INTEGER NOT NULL DEFAULT 50,
          duration INTEGER NOT NULL DEFAULT 15, created_at TEXT NOT NULL,
          auction_ends_at TEXT, currency TEXT DEFAULT 'Coins', round INTEGER DEFAULT 1
        );
        CREATE TABLE IF NOT EXISTS players(
          id TEXT PRIMARY KEY, room_code TEXT NOT NULL, name TEXT NOT NULL, avatar TEXT NOT NULL,
          balance INTEGER NOT NULL, joined_at TEXT NOT NULL, token TEXT NOT NULL, ready INTEGER DEFAULT 0,
          FOREIGN KEY(room_code) REFERENCES rooms(code) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS items(
          id TEXT PRIMARY KEY, room_code TEXT NOT NULL, owner_id TEXT NOT NULL, name TEXT NOT NULL,
          description TEXT DEFAULT '', category TEXT DEFAULT 'Other', image_url TEXT DEFAULT '',
          min_bid INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', winner_id TEXT,
          final_price INTEGER, winner_balance INTEGER, position INTEGER NOT NULL DEFAULT 0,
          FOREIGN KEY(room_code) REFERENCES rooms(code) ON DELETE CASCADE
        );
        CREATE TABLE IF NOT EXISTS bids(
          id INTEGER PRIMARY KEY AUTOINCREMENT, item_id TEXT NOT NULL, player_id TEXT NOT NULL,
          amount INTEGER NOT NULL, created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS item_passes(
          item_id TEXT NOT NULL, player_id TEXT NOT NULL, created_at TEXT NOT NULL,
          PRIMARY KEY(item_id, player_id)
        );
        """)
        c.executescript("""CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, salt TEXT, password TEXT, token TEXT UNIQUE NOT NULL, avatar TEXT NOT NULL, guest INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT, room_code TEXT, name TEXT, message TEXT, created_at TEXT);""")
        c.execute("CREATE TABLE IF NOT EXISTS google_accounts(subject TEXT PRIMARY KEY, account_id TEXT UNIQUE NOT NULL REFERENCES accounts(id))")
        for table in ("accounts", "players", "chat"):
            if "organization" not in {r[1] for r in c.execute(f"PRAGMA table_info({table})")}:
                c.execute(f"ALTER TABLE {table} ADD COLUMN organization TEXT NOT NULL DEFAULT ''")
        if "paused_seconds" not in {r[1] for r in c.execute("PRAGMA table_info(rooms)")}:
            c.execute("ALTER TABLE rooms ADD COLUMN paused_seconds REAL DEFAULT 0")
        for table, fields in {"rooms":{"revision":"INTEGER NOT NULL DEFAULT 0", "mode":"TEXT DEFAULT 'classic'", "shuffle":"INTEGER DEFAULT 0", "password_hash":"TEXT DEFAULT ''", "generation":"INTEGER DEFAULT 1", "rematch_open":"INTEGER NOT NULL DEFAULT 0", "starts_at":"TEXT DEFAULT ''", "rematch_requester":"TEXT DEFAULT ''", "reaction_events":"TEXT DEFAULT '[]'"}, "players":{"active_client":"TEXT NOT NULL DEFAULT ''", "last_seen":"TEXT DEFAULT ''", "left_room":"INTEGER NOT NULL DEFAULT 0", "rematch_response":"TEXT NOT NULL DEFAULT ''", "readiness_request":"TEXT DEFAULT ''", "account_id":"TEXT DEFAULT ''", "team_color":"TEXT DEFAULT '#694be4'", "team_logo":"TEXT DEFAULT ''"}, "accounts":{"active_client":"TEXT NOT NULL DEFAULT ''", "team_color":"TEXT DEFAULT '#694be4'", "team_logo":"TEXT DEFAULT ''"}}.items():
            existing = {r[1] for r in c.execute(f"PRAGMA table_info({table})")}
            for key, definition in fields.items():
                if key not in existing:
                    c.execute(f"ALTER TABLE {table} ADD COLUMN {key} {definition}")
        c.execute("CREATE TABLE IF NOT EXISTS auction_archive(code TEXT, generation INTEGER, account_id TEXT, summary TEXT, PRIMARY KEY(code,generation,account_id))")
        for table in ("accounts", "players"):
            if "expires_at" not in {r[1] for r in c.execute(f"PRAGMA table_info({table})")}:
                c.execute(f"ALTER TABLE {table} ADD COLUMN expires_at TEXT")
                c.execute(f"UPDATE {table} SET expires_at=datetime('now','+7 days')")
            c.execute(f"CREATE TRIGGER IF NOT EXISTS {table}_expiry_insert AFTER INSERT ON {table} BEGIN UPDATE {table} SET expires_at=datetime('now','+7 days') WHERE id=NEW.id; END")
            c.execute(f"CREATE TRIGGER IF NOT EXISTS {table}_expiry_rotate AFTER UPDATE OF token ON {table} BEGIN UPDATE {table} SET expires_at=datetime('now','+7 days') WHERE id=NEW.id; END")
        c.execute("CREATE INDEX IF NOT EXISTS bids_item_idx ON bids(item_id,id)")
        c.execute("CREATE INDEX IF NOT EXISTS players_room_idx ON players(room_code)")
        c.execute("CREATE INDEX IF NOT EXISTS players_account_idx ON players(account_id)")
        c.execute("CREATE INDEX IF NOT EXISTS items_room_idx ON items(room_code,position)")
        c.execute("CREATE INDEX IF NOT EXISTS chat_room_idx ON chat(room_code,id)")
        cols = {r[1] for r in c.execute("PRAGMA table_info(rooms)")}
        if "auction_ends_at" not in cols:
            c.execute("ALTER TABLE rooms ADD COLUMN auction_ends_at TEXT")


init_db()


def now_utc():
    return datetime.now(timezone.utc)


def iso(dt):
    return dt.isoformat()


# Presence is persisted across cloud workers. A missed heartbeat is not a forfeit.
def presence(row, now=None):
    if row["left_room"]:
        return "left"
    try:
        elapsed = ((now or now_utc()) - datetime.fromisoformat(row["last_seen"])).total_seconds()
    except (TypeError, ValueError):
        return "offline"
    return "online" if elapsed < 18 else "reconnecting" if elapsed < 40 else "offline"


def room_members(c, code):
    return c.execute("SELECT id,ready,last_seen,left_room,rematch_response FROM players WHERE room_code=? ORDER BY joined_at", (code,)).fetchall()


def active_members(c, code):
    return [p for p in room_members(c, code) if presence(p) in ("online", "reconnecting")]


SESSION_CONFLICT = "This session is active on another screen."

def client_digest(client):
    if not isinstance(client, str) or not client:
        return ""
    if len(client) != 64 or any(ch not in "0123456789abcdef" for ch in client):
        raise HTTPException(400, "Invalid screen credential.")
    return hashlib.sha256(client.encode()).hexdigest()

def verify_client(row, client):
    if row["active_client"] and not hmac.compare_digest(row["active_client"], client_digest(client)):
        raise HTTPException(409, SESSION_CONFLICT)

def account_lock_suffix(c, lock):
    # SQLite already serializes writers with BEGIN IMMEDIATE. PostgreSQL
    # row locks require no dummy UPDATE, WAL write or expiry-trigger work.
    return " FOR UPDATE" if lock and not isinstance(c, sqlite3.Connection) else ""

def account_session(c, authorization, client, *, lock=False, claim=False, takeover=False):
    token = authorization.removeprefix("Bearer ")
    row = c.execute("SELECT * FROM accounts WHERE token=? AND expires_at>datetime('now')" + account_lock_suffix(c, lock), (token,)).fetchone()
    if not row:
        raise HTTPException(401, "Sign in again.")
    if not (claim and takeover):
        verify_client(row, client)
    if claim and client:
        digest = client_digest(client)
        if row["active_client"] != digest:
            c.execute("UPDATE accounts SET active_client=? WHERE id=?", (digest, row["id"]))
    return row

def player_session(c, code, token, client="", *, lock=False):
    if not lock:
        row = c.execute("""SELECT p.id,p.account_id,
            CASE WHEN p.account_id='' THEN p.active_client ELSE a.active_client END AS active_client
            FROM players p LEFT JOIN accounts a ON a.id=p.account_id
            WHERE p.room_code=? AND p.token=? AND p.left_room=0 AND p.expires_at>datetime('now')
            AND (p.account_id='' OR a.id IS NOT NULL)""", (code, token)).fetchone()
        if row:
            verify_client(row, client)
        return row
    row = c.execute("SELECT id,account_id,active_client FROM players WHERE room_code=? AND token=? AND left_room=0 AND expires_at>datetime('now')", (code, token)).fetchone()
    if not row:
        return None
    if row["account_id"]:
        owner = c.execute("SELECT active_client FROM accounts WHERE id=?" + account_lock_suffix(c, lock), (row["account_id"],)).fetchone()
        if not owner:
            return None
        verify_client(owner, client)
        # A logout may have rotated the room token while PostgreSQL waited
        # for the account lock. SQLite already held the write lock.
        if not isinstance(c, sqlite3.Connection) and not c.execute("SELECT 1 FROM players WHERE id=? AND token=? AND left_room=0 AND expires_at>datetime('now')", (row["id"],token)).fetchone():
            return None
    else:
        verify_client(row, client)
    return row


class RoomPrincipal(str):
    def __new__(cls, value, token, client):
        result = super().__new__(cls, value)
        result.token, result.client = token, client
        return result

def require_member(c, code, player_id):
    if isinstance(player_id, RoomPrincipal):
        valid = player_session(c, code, player_id.token, player_id.client, lock=True)
        if valid and valid["id"] == player_id:
            return
    elif c.execute("SELECT 1 FROM players WHERE room_code=? AND id=? AND left_room=0 AND expires_at>datetime('now')", (code, player_id)).fetchone():
        return
    raise HTTPException(401, "Room session ended.")


def interested_players(c, code, item_id, actor, leader=None):
    ids = {p["id"] for p in active_members(c, code)} | {actor}
    if leader:
        ids.add(leader)
    return ids - {p["player_id"] for p in c.execute("SELECT player_id FROM item_passes WHERE item_id=?", (item_id,))}


def rowdict(row):
    return dict(row) if row else None


def get_room(code):
    with db(readonly=True) as c:
        return rowdict(c.execute("SELECT * FROM rooms WHERE code=?", (code.upper(),)).fetchone())


def active_bids(c, item_id):
    return c.execute("""SELECT b.id,b.item_id,b.player_id,b.amount,b.created_at,p.name,p.avatar,p.organization
        FROM bids b JOIN players p ON p.id=b.player_id
        WHERE b.item_id=? AND b.player_id NOT IN (SELECT player_id FROM item_passes WHERE item_id=?)
        ORDER BY b.amount DESC,b.id DESC""", (item_id, item_id)).fetchall()


def start_remaining_ms(room, now=None):
    if room["status"] != "live" or not room["starts_at"]:
        return 0
    return max(0, int((datetime.fromisoformat(room["starts_at"]) - (now or now_utc())).total_seconds() * 1000 + .999))


def fresh_reactions(raw, now=None):
    # Bounded short-lived transport, shared across workers; never archived.
    now = now or now_utc()
    try:
        return [event for event in json.loads(raw or "[]")
                if 0 <= (now - datetime.fromisoformat(event["created_at"])).total_seconds() < 4][-24:]
    except (ValueError, TypeError, KeyError):
        return []


def snapshot(code, token=None, client=""):
    code = code.upper()
    with db(code) as c:
        if token is not None:
            valid = player_session(c, code, token, client)
            if not valid:
                return None
        room = rowdict(c.execute("SELECT * FROM rooms WHERE code=?", (code.upper(),)).fetchone())
        if not room:
            return None
        if DATABASE_URL and room["status"] == "live":
            deadline = room.get("auction_ends_at")
            if deadline and datetime.fromisoformat(deadline) <= now_utc():
                live = c.execute("SELECT id FROM items WHERE room_code=? AND status='live'", (code.upper(),)).fetchone()
                if live:
                    eligible = active_bids(c, live["id"])
                    close_item(c, code.upper(), live["id"], eligible[0] if eligible else None)
                    c.execute("UPDATE rooms SET revision=revision+1 WHERE code=?", (code,))
                    room = rowdict(c.execute("SELECT * FROM rooms WHERE code=?", (code.upper(),)).fetchone())
        players = [dict(x) for x in c.execute("SELECT id,name,avatar,balance,ready,readiness_request,organization,team_color,team_logo,last_seen,left_room,rematch_response FROM players WHERE room_code=? ORDER BY joined_at", (code.upper(),))]
        for p in players:
            p["presence"] = presence(p)
            p.pop("last_seen", None)
            p.pop("left_room", None)
        items = [dict(x) for x in c.execute("SELECT * FROM items WHERE room_code=? ORDER BY position", (code.upper(),))]
        pmap = {p["id"]: p for p in players}
        # Three batched queries instead of three queries per wishlist item.
        recent = {}
        for row in c.execute("""SELECT * FROM (
                SELECT b.item_id,b.id,b.amount,b.created_at,b.player_id,p.name,p.avatar,p.organization,
                    ROW_NUMBER() OVER (PARTITION BY b.item_id ORDER BY b.id DESC) AS rn
                FROM bids b JOIN players p ON p.id=b.player_id
                JOIN items i ON i.id=b.item_id WHERE i.room_code=?
            ) AS ranked_bids WHERE rn<=12 ORDER BY item_id,id DESC""", (code,)):
            bid = dict(row)
            iid = bid.pop("item_id")
            bid.pop("rn")
            recent.setdefault(iid, []).append(bid)
        passes = {}
        for row in c.execute("""SELECT ip.item_id,ip.player_id,ip.created_at,p.name,p.avatar,p.organization
            FROM item_passes ip JOIN players p ON p.id=ip.player_id
            JOIN items i ON i.id=ip.item_id WHERE i.room_code=? ORDER BY ip.created_at""", (code,)):
            passed = dict(row)
            iid = passed.pop("item_id")
            passes.setdefault(iid, []).append(passed)
        leaders = {}
        for row in c.execute("""SELECT * FROM (
                SELECT b.item_id,b.player_id,b.amount,p.name,p.organization,
                    ROW_NUMBER() OVER (PARTITION BY b.item_id ORDER BY b.amount DESC,b.id DESC) AS rn
                FROM bids b JOIN players p ON p.id=b.player_id JOIN items i ON i.id=b.item_id
                WHERE i.room_code=? AND NOT EXISTS (
                    SELECT 1 FROM item_passes ip WHERE ip.item_id=b.item_id AND ip.player_id=b.player_id
                )
            ) AS ranked_leaders WHERE rn=1""", (code,)):
            leaders[row["item_id"]] = dict(row)
        for item in items:
            iid = item["id"]
            owner = pmap.get(item["owner_id"], {})
            winner = pmap.get(item["winner_id"], {})
            leader = leaders.get(iid, {})
            item["owner_name"] = owner.get("name", "Unknown")
            item["winner_name"] = winner.get("name")
            item["owner_organization"] = owner.get("organization", "")
            item["winner_organization"] = winner.get("organization", "")
            item["winner_balance"] = item.get("winner_balance")
            item["bids"] = recent.get(iid, [])
            item["passes"] = passes.get(iid, [])
            item["current_bid"] = leader.get("amount")
            item["current_bidder_id"] = leader.get("player_id")
            item["current_bidder_name"] = leader.get("name")
            item["current_bidder_organization"] = leader.get("organization", "")
        room.pop("password_hash", None)
        now = now_utc()
        start_ms = start_remaining_ms(room, now)
        reactions = fresh_reactions(room.pop("reaction_events", "[]"), now)
        deadline = room.get("auction_ends_at")
        remaining = None
        if room["status"] == "paused":
            remaining = int(room["paused_seconds"] + .999)
        if room["status"] == "live" and deadline:
            try:
                remaining = max(0, int((datetime.fromisoformat(deadline) - now).total_seconds() - start_ms / 1000 + 0.999))
            except (TypeError, ValueError):
                remaining = 0
        sold = []
        for item in items:
            if item["status"] == "sold":
                sold.append({"item_id": item["id"], "item_name": item["name"], "winner_id": item["winner_id"],
                             "winner_name": item["winner_name"], "winner_organization": item["winner_organization"], "final_price": item["final_price"],
                             "winner_balance": item["winner_balance"]})
        return {"room": room, "players": players, "items": items, "auction_remaining": remaining, "start_remaining_ms": start_ms, "reactions": reactions, "purchases": sold, "chat": [dict(x) for x in c.execute("SELECT * FROM (SELECT * FROM chat WHERE room_code=? ORDER BY id DESC LIMIT 60) AS recent_chat ORDER BY id", (code.upper(),))]}


async def broadcast(code):
    if DATABASE_URL:
        return  # Cloud clients observe the shared database in their own WebSocket.
    data = snapshot(code)
    if not data:
        return
    # Validate all local recipients with one read, not a database transaction
    # per socket. Cloud clients continue to use the revision-only HTTP path.
    with db(readonly=True) as c:
        authorized = {r["token"]: r for r in c.execute("""SELECT p.token,
            CASE WHEN p.account_id='' THEN p.active_client ELSE a.active_client END AS active_client
            FROM players p LEFT JOIN accounts a ON a.id=p.account_id
            WHERE p.room_code=? AND p.left_room=0 AND p.expires_at>datetime('now')
            AND (p.account_id='' OR a.id IS NOT NULL)""", (code.upper(),))}
    # A slow or abandoned socket must not block the room timer or other players.
    async def deliver(ws):
        try:
            member = authorized.get(ws.query_params.get("token", ""))
            if not member:
                raise HTTPException(401, "Room session ended.")
            verify_client(member, ws.query_params.get("client", ""))
            await asyncio.wait_for(ws.send_json({"type": "state", "data": data}), timeout=1.0)
        except Exception:
            connections.get(code.upper(), set()).discard(ws)
            try:
                await asyncio.wait_for(ws.close(code=1011), timeout=0.5)
            except Exception:
                pass
    await asyncio.gather(*(deliver(ws) for ws in list(connections.get(code.upper(), set()))))


def set_deadline(c, code, delay=0):
    room = c.execute("SELECT duration FROM rooms WHERE code=?", (code,)).fetchone()
    start = now_utc() + timedelta(seconds=delay)
    deadline = iso(start + timedelta(seconds=room["duration"]))
    c.execute("UPDATE rooms SET auction_ends_at=?,starts_at=? WHERE code=?", (deadline, iso(start) if delay else "", code))


def settle_winner(c, item_id, winner):
    """Settle exactly one already-validated winning bid."""
    c.execute("UPDATE items SET status='sold',winner_id=?,final_price=? WHERE id=?", (winner["player_id"], winner["amount"], item_id))
    c.execute("UPDATE players SET balance=balance-? WHERE id=?", (winner["amount"], winner["player_id"]))
    c.execute("UPDATE items SET winner_balance=(SELECT balance FROM players WHERE id=?) WHERE id=?", (winner["player_id"], item_id))


def close_item(c, code, item_id, winner = None):
    """Close a live item, charge the eligible winner, and activate the next item."""
    if winner:
        settle_winner(c, item_id, winner)
    else:
        round_no = c.execute("SELECT round FROM rooms WHERE code=?", (code,)).fetchone()[0]
        c.execute("UPDATE items SET status=?,winner_id=NULL,final_price=NULL WHERE id=?", ("retry" if round_no == 1 else "unsold", item_id))
    nxt = c.execute("SELECT id FROM items WHERE room_code=? AND status='pending' ORDER BY position LIMIT 1", (code,)).fetchone()
    if not nxt and c.execute("SELECT round FROM rooms WHERE code=?", (code,)).fetchone()[0] == 1:
        if c.execute("SELECT 1 FROM items WHERE room_code=? AND status='retry'", (code,)).fetchone():
            c.execute("UPDATE rooms SET round=2 WHERE code=?", (code,))
        for row in c.execute("SELECT id FROM items WHERE room_code=? AND status='retry'", (code,)).fetchall():
            c.execute("DELETE FROM bids WHERE item_id=?", (row[0],))
            c.execute("DELETE FROM item_passes WHERE item_id=?", (row[0],))
        c.execute("UPDATE items SET status='pending' WHERE room_code=? AND status='retry'", (code,))
        nxt = c.execute("SELECT id FROM items WHERE room_code=? AND status='pending' ORDER BY position LIMIT 1", (code,)).fetchone()
    if nxt:
        c.execute("UPDATE items SET status='live' WHERE id=?", (nxt["id"],))
        set_deadline(c, code)
    else:
        c.execute("UPDATE rooms SET status='finished',starts_at='',reaction_events='[]',auction_ends_at=NULL WHERE code=?", (code,))
        archive_room(c, code)
    return nxt["id"] if nxt else None


async def advance_auction(code, item_id, winner = None):
    with db(code, changed=True) as c:
        current = c.execute("SELECT status FROM items WHERE id=? AND room_code=?", (item_id, code)).fetchone()
        room = c.execute("SELECT auction_ends_at,status FROM rooms WHERE code=?", (code,)).fetchone()
        if not room or room["status"] != "live" or datetime.fromisoformat(room["auction_ends_at"]) > now_utc():
            return
        if not current or current["status"] != "live":
            return
        bids = active_bids(c, item_id)
        next_id = close_item(c, code, item_id, bids[0] if bids else None)
    await broadcast(code)
    if next_id:
        start_clock(code, next_id)


def start_clock(code, item_id):
    if DATABASE_URL:
        return  # Persisted deadlines are settled on the next authenticated snapshot.
    old = timers.get(code)
    if old and old is not asyncio.current_task() and not old.done():
        old.cancel()
    timers[code] = asyncio.create_task(auction_clock(code, item_id))


async def auction_clock(code, item_id):
    try:
        while True:
            data = snapshot(code)
            if not data or data["room"]["status"] != "live":
                return
            live = next((x for x in data["items"] if x["status"] == "live"), None)
            if not live or live["id"] != item_id:
                return
            await broadcast(code)
            remaining = data["auction_remaining"] or 0
            if remaining <= 0:
                eligible = None
                with db() as c:
                    bids = active_bids(c, item_id)
                    if bids:
                        eligible = {"player_id": bids[0]["player_id"], "amount": bids[0]["amount"]}
                await advance_auction(code, item_id, eligible)
                if timers.get(code) is not asyncio.current_task():
                    return
            await asyncio.sleep(min(1, max(0.1, remaining)))
    except asyncio.CancelledError:
        return


class CreateRoom(BaseModel):
    mode: str = "classic"
    shuffle: bool = False
    password: str = Field(default = "", max_length = 80)
    organization: str = Field(default = "", max_length = 50)
    name: str = Field(min_length = 1, max_length = 20)
    avatar: str = Field(default = "😎", max_length = 12)
    starting_coins: int = Field(default = 1000, ge = 100, le = 100000)
    bid_increment: int = Field(default = 50, ge = 1, le = 10000)
    duration: int = Field(default = 15, ge = 5, le = 60)
    currency: str = "Coins"


class JoinRoom(BaseModel):
    password: str = Field(default = "", max_length = 80)
    organization: str = Field(default = "", max_length = 50)
    name: str = Field(min_length = 1, max_length = 20)
    avatar: str = Field(default = "🙂", max_length = 12)


class AddItem(BaseModel):
    name: str = Field(min_length = 1, max_length = 60)
    description: str = Field(default = "", max_length = 200)
    category: str = Field(default = "Other", max_length = 40)
    image_url: str = Field(default = "", max_length = 2048)
    min_bid: int = Field(ge = 1, le = 1000000)


def authenticate(code: str, authorization: str = Header(default=""), x_last_raise_client: str = Header(default="")):
    token = authorization.removeprefix("Bearer ")
    with db(readonly=True) as c:
        row = player_session(c, code.upper(), token, x_last_raise_client)
    if not row:
        raise HTTPException(401, "Invalid player session.")
    return RoomPrincipal(row["id"], token, x_last_raise_client)


def clean_name(name):
    name = " ".join(name.split())
    if not name:
        raise HTTPException(400, "Name cannot be blank.")
    return name

@app.get("/healthz")
def health():
    with db(readonly=True) as c:
        c.execute("SELECT 1").fetchone()
    return {"status": "ok", "version": "1.2.1"}


@app.get("/")
def home():
    return FileResponse(BASE / "static" / "index.html", headers={"Cache-Control": "no-cache"})


def cloud_threaded(handler):
    """Keep synchronous database I/O off the WebSocket event loop in cloud mode.

    Cloud handlers do not start local auction tasks or broadcast to local sockets.
    SQLite keeps its original event-loop behavior.
    """
    @wraps(handler)
    async def call(*args, **kwargs):
        if DATABASE_URL:
            return await asyncio.to_thread(lambda: asyncio.run(handler(*args, **kwargs)))
        return await handler(*args, **kwargs)
    return call


@app.post("/api/rooms")
@cloud_threaded
async def create_room(payload: CreateRoom, authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    code = ''.join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(6))
    player_id = secrets.token_urlsafe(12)
    token = secrets.token_urlsafe(32)
    name = clean_name(payload.name)
    if payload.mode not in ("classic", "rapid", "ipl", "custom"):
        raise HTTPException(400, "Invalid mode")
    if payload.currency not in ("Coins", "₹", "$", "€", "£", "Gems"):
        raise HTTPException(400, "Invalid currency.")
    with db() as c:
        while c.execute("SELECT 1 FROM rooms WHERE code=?", (code,)).fetchone():
            code = ''.join(secrets.choice(string.ascii_uppercase + string.digits) for _ in range(6))
        c.execute("INSERT INTO rooms(code,host_id,status,starting_coins,bid_increment,duration,created_at,currency) VALUES(?,?,?,?,?,?,?,?)",
                  (code, player_id, "lobby", payload.starting_coins, payload.bid_increment, payload.duration, iso(now_utc()), payload.currency))
        c.execute("INSERT INTO players(id,room_code,name,avatar,balance,joined_at,token,organization,last_seen) VALUES(?,?,?,?,?,?,?,?,?)",
                  (player_id, code, name, payload.avatar, payload.starting_coins, iso(now_utc()), token, " ".join(payload.organization.split()), iso(now_utc())))
        c.execute("UPDATE rooms SET mode=?,shuffle=?,password_hash=? WHERE code=?", (payload.mode, int(payload.shuffle), room_password(payload.password), code))
        link_account(c, player_id, authorization, x_last_raise_client)
    return {"code": code, "player_id": player_id, "token": token, "state": snapshot(code)}


@app.get("/api/rooms/{code}/availability")
def room_availability(code: str, authorization: str = Header(default=""), x_last_raise_client: str = Header(default="")):
    code = code.upper()
    with db(readonly=True) as c:
        account_session(c, authorization, x_last_raise_client)
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        available = bool(room and room["status"] == "lobby" and now_utc() - datetime.fromisoformat(room["created_at"]) <= timedelta(days=1) and c.execute("SELECT COUNT(*) FROM players WHERE room_code=?", (code,)).fetchone()[0] < 8)
        return {"available": available, "password_required": bool(available and room["password_hash"])}

@app.post("/api/rooms/{code}/join")
@cloud_threaded
async def join_room(code: str, payload: JoinRoom, authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    code = code.upper()
    with db(code, changed=True) as c:
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not room:
            raise HTTPException(404, "Room code not found.")
        if room["status"] != "lobby":
            raise HTTPException(400, "This auction has already started.")
        if room["password_hash"] and not check_room_password(payload.password, room["password_hash"]):
            raise HTTPException(403, "Incorrect room password")
        count = c.execute("SELECT COUNT(*) n FROM players WHERE room_code=?", (code,)).fetchone()["n"]
        if count >= 8:
            raise HTTPException(400, "Room is full (maximum 8 players).")
        name = clean_name(payload.name)
        if now_utc() - datetime.fromisoformat(room["created_at"]) > timedelta(days = 1):
            raise HTTPException(400, "Inactive invite code.")
        pid = secrets.token_urlsafe(12)
        token = secrets.token_urlsafe(32)
        c.execute("INSERT INTO players(id,room_code,name,avatar,balance,joined_at,token,organization,last_seen) VALUES(?,?,?,?,?,?,?,?,?)",
                  (pid, code, name, payload.avatar, room["starting_coins"], iso(now_utc()), token, " ".join(payload.organization.split()), iso(now_utc())))
        identity = link_account(c, pid, authorization, x_last_raise_client)
        # Names are display labels, never identities. Preserve the original
        # account name and make only a colliding room label distinct.
        occupied = {p[0].casefold() for p in c.execute("SELECT name FROM players WHERE room_code=? AND id!=?", (code, pid))}
        if name.casefold() in occupied:
            label = next((f"{name} · {identity[:n].upper()}" for n in range(6, len(identity)+1) if f"{name} · {identity[:n].upper()}".casefold() not in occupied), None)
            if label is None:
                label = f"{name} · {pid}"
            c.execute("UPDATE players SET name=? WHERE id=?", (label, pid))
    await broadcast(code)
    return {"code": code, "player_id": pid, "token": token, "state": snapshot(code)}


@app.post("/api/rooms/{code}/items")
@cloud_threaded
async def add_item(code: str, payload: AddItem, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT status FROM rooms WHERE code=?", (code,)).fetchone()
        if not room:
            raise HTTPException(404, "Room not found.")
        if room["status"] != "lobby":
            raise HTTPException(400, "Wishlist is locked after the auction starts.")
        player = c.execute("SELECT id FROM players WHERE id=? AND room_code=?", (player_id, code)).fetchone()
        if not player:
            raise HTTPException(403, "Player does not belong to this room.")
        name = clean_name(payload.name)
        if any(r[0].casefold() == name.casefold() for r in c.execute("SELECT name FROM items WHERE room_code=?", (code,))):
            raise HTTPException(409, "Item already exists in this room.")
        c.execute("UPDATE players SET ready=0 WHERE id=?", (player_id,))
        count = c.execute("SELECT COUNT(*) n FROM items WHERE room_code=?", (code,)).fetchone()["n"]
        iid = secrets.token_urlsafe(10)
        c.execute("INSERT INTO items(id,room_code,owner_id,name,description,category,image_url,min_bid,position) VALUES(?,?,?,?,?,?,?,?,?)",
                  (iid, code, player_id, name, payload.description, payload.category, payload.image_url, payload.min_bid, count))
    await broadcast(code)
    return {"state": snapshot(code)}


@app.delete("/api/rooms/{code}/items/{item_id}")
@cloud_threaded
async def delete_item(code: str, item_id: str, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        item = c.execute("SELECT * FROM items WHERE id=? AND room_code=?", (item_id, code)).fetchone()
        room = c.execute("SELECT status FROM rooms WHERE code=?", (code,)).fetchone()
        if not item or not room:
            raise HTTPException(404, "Item not found.")
        if room["status"] != "lobby" or item["owner_id"] != player_id:
            raise HTTPException(403, "You cannot remove this item.")
        c.execute("DELETE FROM items WHERE id=?", (item_id,))
        c.execute("UPDATE players SET ready=0 WHERE id=?", (player_id,))
    await broadcast(code)
    return {"state": snapshot(code)}


class LobbySettings(BaseModel):
    starting_coins: int = Field(ge=100, le=100000)
    duration: int = Field(ge=5, le=60)
    generation: int

@app.patch("/api/rooms/{code}/settings")
@cloud_threaded
async def edit_room_settings(code: str, payload: LobbySettings, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if room["host_id"] != player_id:
            raise HTTPException(403, "Only the host can edit room settings.")
        if room["status"] != "lobby" or room["generation"] != payload.generation:
            raise HTTPException(409, "Settings are locked once the auction starts.")
        if c.execute("SELECT 1 FROM items WHERE room_code=? AND min_bid>?", (code, payload.starting_coins)).fetchone():
            raise HTTPException(400, "Starting wallet cannot be below an item's minimum bid.")
        c.execute("UPDATE rooms SET starting_coins=?,duration=? WHERE code=?", (payload.starting_coins, payload.duration, code))
        c.execute("UPDATE players SET balance=?,ready=0,readiness_request='' WHERE room_code=? AND left_room=0", (payload.starting_coins, code))
    await broadcast(code)
    return {"state": snapshot(code)}

@app.post("/api/rooms/{code}/start")
@cloud_threaded
async def start_auction(code: str, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not room:
            raise HTTPException(404, "Room not found.")
        if room["status"] != "lobby":
            raise HTTPException(409, "Auction already started or completed.")
        if room["host_id"] != player_id:
            raise HTTPException(403, "Only the host can start the auction.")
        members = active_members(c, code)
        n = len(members)
        items = c.execute("SELECT COUNT(*) n FROM items WHERE room_code=?", (code,)).fetchone()["n"]
        if n < 2:
            raise HTTPException(400, "At least 2 players are required.")
        if not any(p["id"] == player_id for p in members) or any(not p["ready"] for p in members):
            raise HTTPException(409, "Wait for all members to finish their wishlists.")
        if items < 1:
            raise HTTPException(400, "Add at least one wishlist item.")
        c.execute("UPDATE rooms SET status='live' WHERE code=?", (code,))
        c.execute("UPDATE items SET status='pending' WHERE room_code=?", (code,))
        if room["shuffle"]:
            ids = [x[0] for x in c.execute("SELECT id FROM items WHERE room_code=?", (code,))]
            random.shuffle(ids)
            for pos, i in enumerate(ids):
                c.execute("UPDATE items SET position=? WHERE id=?", (pos, i))
        first = c.execute("SELECT id FROM items WHERE room_code=? ORDER BY position LIMIT 1", (code,)).fetchone()
        c.execute("UPDATE items SET status='live' WHERE id=?", (first["id"],))
        set_deadline(c, code, START_DELAY_SECONDS)
    start_clock(code, first["id"])
    await broadcast(code)
    return {"state": snapshot(code)}


@app.post("/api/rooms/{code}/bid")
@cloud_threaded
async def place_bid(code: str, amount: int, item_id: str, round_no: int, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not room or room["status"] != "live":
            raise HTTPException(400, "No live auction.")
        if start_remaining_ms(room):
            raise HTTPException(409, "Wait for the starting countdown.")
        player = c.execute("SELECT * FROM players WHERE id=? AND room_code=?", (player_id, code)).fetchone()
        if not player:
            raise HTTPException(403, "Player not in this room.")
        item = c.execute("SELECT * FROM items WHERE room_code=? AND status='live'", (code,)).fetchone()
        if not item or item["id"] != item_id or room["round"] != round_no:
            raise HTTPException(409, "Auction item has changed.")
        if c.execute("SELECT 1 FROM item_passes WHERE item_id=? AND player_id=?", (item["id"], player_id)).fetchone():
            raise HTTPException(403, "You passed on this item and cannot bid again until the next item.")
        if room["auction_ends_at"] and datetime.fromisoformat(room["auction_ends_at"]) <= now_utc():
            raise HTTPException(400, "The bidding timer has ended.")
        bids = active_bids(c, item["id"])
        if bids and bids[0]["player_id"] == player_id:
            raise HTTPException(409, "You are already leading.")
        minimum = item["min_bid"] if not bids else bids[0]["amount"] + room["bid_increment"]
        if amount < minimum:
            raise HTTPException(400, f"Bid must be at least {minimum}.")
        if amount > player["balance"]:
            raise HTTPException(400, "Your remaining purse is too low for this bid.")
        c.execute("INSERT INTO bids(item_id,player_id,amount,created_at) VALUES(?,?,?,?)",
                  (item["id"], player_id, amount, iso(now_utc())))
        set_deadline(c, code)
        remaining_players = interested_players(c, code, item["id"], player_id)
        # If everyone else has passed, the final interested bidder wins immediately after bidding.
        if len(remaining_players) == 1:
            next_id = close_item(c, code, item["id"], {"player_id": player_id, "amount": amount})
        else:
            next_id = None
    await broadcast(code)
    if next_id:
        start_clock(code, next_id)
    return {"state": snapshot(code)}


@app.post("/api/rooms/{code}/pass")
@cloud_threaded
async def pass_item(code: str, item_id: str, round_no: int, player_id: str = Depends(authenticate)):
    code = code.upper()
    next_id = None
    result = "passed"
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if not room or room["status"] != "live":
            raise HTTPException(400, "There is no live auction to pass on.")
        if start_remaining_ms(room):
            raise HTTPException(409, "Wait for the starting countdown.")
        player = c.execute("SELECT id FROM players WHERE id=? AND room_code=?", (player_id, code)).fetchone()
        if not player:
            raise HTTPException(403, "Player not in this room.")
        item = c.execute("SELECT * FROM items WHERE room_code=? AND status='live'", (code,)).fetchone()
        if not item or item["id"] != item_id or room["round"] != round_no:
            raise HTTPException(409, "Auction item has changed.")
        if room["auction_ends_at"] and datetime.fromisoformat(room["auction_ends_at"]) <= now_utc():
            raise HTTPException(400, "The bidding timer has ended. The result is being finalized.")
        if c.execute("SELECT 1 FROM item_passes WHERE item_id=? AND player_id=?", (item["id"], player_id)).fetchone():
            raise HTTPException(409, "You have already passed on this item.")
        bids = active_bids(c, item["id"])
        if bids and bids[0]["player_id"] == player_id:
            raise HTTPException(409, "You are the highest bidder. You cannot pass until another player outbids you.")
        c.execute("INSERT INTO item_passes(item_id,player_id,created_at) VALUES(?,?,?)", (item["id"], player_id, iso(now_utc())))
        eligible = active_bids(c, item["id"])
        remaining_players = len(interested_players(c, code, item["id"], player_id, eligible[0]["player_id"] if eligible else None))
        # When only the current highest bidder remains interested, award it immediately.
        if remaining_players == 0:
            next_id = close_item(c, code, item["id"], None)
            result = "unsold"
        elif remaining_players == 1 and eligible and eligible[0]["player_id"] not in [x["player_id"] for x in c.execute("SELECT player_id FROM item_passes WHERE item_id=?", (item["id"],)).fetchall()]:
            next_id = close_item(c, code, item["id"], {"player_id": eligible[0]["player_id"], "amount": eligible[0]["amount"]})
            result = "sold"
    await broadcast(code)
    if next_id:
        start_clock(code, next_id)
    elif result in ("sold", "unsold"):
        # If no next item, close_item already marked the room finished.
        pass
    return {"result": result, "state": snapshot(code)}


@app.websocket("/ws/{code}")
async def websocket_endpoint(ws: WebSocket, code: str):
    code = code.upper()
    def authorize_socket():
        with db(readonly=True) as c:
            try:
                return player_session(c, code, ws.query_params.get("token", ""), ws.query_params.get("client", ""))
            except HTTPException:
                return None
    authorized = await asyncio.to_thread(authorize_socket) if DATABASE_URL else authorize_socket()
    if not authorized:
        await ws.close(code = 1008)
        return
    origin = ws.headers.get("origin")
    if (os.getenv("BIDMATE_PUBLIC") == "1" and origin != "https://" + ws.headers.get("host", "")) or (origin and origin.split("://", 1)[ - 1] != ws.headers.get("host")):
        await ws.close(code = 1008)
        return
    await ws.accept()
    if DATABASE_URL:
        await cloud_room_socket(ws, code)
        return
    connections.setdefault(code, set()).add(ws)
    await ws.send_json({"type": "state", "data": snapshot(code)})
    try:
        while True:
            try:
                await asyncio.wait_for(ws.receive_text(), timeout = 2)
            except asyncio.TimeoutError:
                pass
            with db(readonly=True) as c:
                try:
                    valid = player_session(c, code, ws.query_params.get("token", ""), ws.query_params.get("client", ""))
                except HTTPException:
                    valid = None
                statuses = {p["id"]: presence(p) for p in room_members(c, code)}
            if not valid:
                await ws.close(code = 1008)
                break
            await ws.send_json({"type": "presence", "presence": statuses})
    except WebSocketDisconnect:
        pass
    finally:
        connections.get(code, set()).discard(ws)


def cloud_room_update(code, token, revision, client=""):
    """Cheap authenticated version check; hydrate only when a room changes."""
    with db(readonly=True) as c:
        rows = c.execute("""SELECT r.revision,r.status,r.auction_ends_at,r.starts_at,p.id,p.last_seen,p.left_room,
            CASE WHEN self.account_id='' THEN self.active_client ELSE a.active_client END AS active_client
            FROM rooms r JOIN players self ON self.room_code=r.code JOIN players p ON p.room_code=r.code
            LEFT JOIN accounts a ON a.id=self.account_id
            WHERE r.code=? AND self.token=? AND self.left_room=0 AND self.expires_at>datetime('now')
            AND (self.account_id='' OR a.id IS NOT NULL)""", (code, token)).fetchall()
    info = rows[0] if rows else None
    if not info:
        return None, None
    verify_client(info, client)
    deadline = info["auction_ends_at"]
    live = info["status"] == "live"
    now = now_utc()
    start_ms = start_remaining_ms(info, now)
    remaining = max(0, int((datetime.fromisoformat(deadline) - now).total_seconds() - start_ms / 1000 + .999)) if live and deadline else None
    if revision != info["revision"] or (live and remaining == 0):
        data = snapshot(code, token=token, client=client)
        return ({"type": "state", "data": data}, data["room"]["status"]) if data else (None, None)
    return {"type": "timer", "revision": revision, "remaining": remaining, "start_remaining_ms": start_ms, "presence": {p["id"]: presence(p) for p in rows}}, info["status"]


async def cloud_room_socket(ws, code):
    token = ws.query_params.get("token", "")
    revision = None
    last_remaining = None
    last_presence = None
    last_start = None
    try:
        while True:
            try:
                message, status = await asyncio.to_thread(cloud_room_update, code, token, revision, ws.query_params.get("client", ""))
            except HTTPException:
                await ws.close(code=1008)
                return
            if message is None:
                await ws.close(code=1008)
                return
            if message["type"] == "state":
                revision = message["data"]["room"]["revision"]
                last_remaining = message["data"]["auction_remaining"]
                last_start = message["data"]["start_remaining_ms"]
                last_presence = {p["id"]: p["presence"] for p in message["data"]["players"]}
                await ws.send_json(message)
            elif message["remaining"] != last_remaining or message["presence"] != last_presence or message["start_remaining_ms"] != last_start:
                last_remaining = message["remaining"]
                last_start = message["start_remaining_ms"]
                last_presence = message["presence"]
                await ws.send_json(message)
            delay = 0.75 if status == "live" else 1.5
            until = asyncio.get_running_loop().time() + delay
            while (remaining := until - asyncio.get_running_loop().time()) > 0:
                try:
                    await asyncio.wait_for(ws.receive_text(), remaining)
                except asyncio.TimeoutError:
                    break
    except WebSocketDisconnect:
        pass


@app.get("/api/rooms/{code}")
def get_room_state(code: str, player_id: str = Depends(authenticate)):
    data = snapshot(code.upper(), token=player_id.token, client=player_id.client)
    if not data:
        raise HTTPException(404, "Room not found.")
    return data


@app.get("/api/rooms/{code}/sync")
def sync_room(code: str, revision: Optional[int] = None, authorization: str = Header(default=""), x_last_raise_client: str = Header(default="")):
    """One bounded, authenticated version check, independent of any socket.

    Missing revision requests a fresh snapshot. Both storage engines have
    monotonic room revisions; Neon settles expired items under its room lock.
    """
    code = code.upper()
    token = authorization.removeprefix("Bearer ")
    if not token:
        raise HTTPException(401, "Invalid player session.")
    message, _ = cloud_room_update(code, token, revision, x_last_raise_client)
    if message is None:
        raise HTTPException(401, "Invalid player session.")
    message["transport"] = "http" if DATABASE_URL else "websocket"
    return message


async def resume_live_auctions():
    if DATABASE_URL:
        return
    with db() as c:
        live = c.execute("SELECT r.code,i.id,r.auction_ends_at FROM rooms r JOIN items i ON i.room_code=r.code AND i.status='live' WHERE r.status='live'").fetchall()
        for row in live:
            if not row["auction_ends_at"]:
                set_deadline(c, row["code"])
            start_clock(row["code"], row["id"])

@app.post("/api/rooms/{code}/ready")
@cloud_threaded
async def ready(code: str, value: bool, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        if c.execute("SELECT status FROM rooms WHERE code=?", (code,)).fetchone()[0] != "lobby":
            raise HTTPException(409, "Wishlist locked.")
        c.execute("UPDATE players SET ready=?,readiness_request='' WHERE id=?", (int(value), player_id))
    await broadcast(code)
    return {"state": snapshot(code)}


@app.post("/api/rooms/{code}/request-ready")
@cloud_threaded
async def request_ready(code: str, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT host_id,status FROM rooms WHERE code=?", (code,)).fetchone()
        if room["host_id"] != player_id:
            raise HTTPException(403, "Only the host can request readiness.")
        if room["status"] != "lobby":
            raise HTTPException(409, "Auction already started.")
        c.execute("UPDATE players SET readiness_request='requested' WHERE room_code=? AND id!=? AND left_room=0 AND ready=0 AND readiness_request!='requested'", (code, player_id))
    await broadcast(code)
    return {"ok": True}

@app.post("/api/rooms/{code}/readiness-response")
@cloud_threaded
async def readiness_response(code: str, done: bool, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT host_id,status FROM rooms WHERE code=?", (code,)).fetchone()
        if room["status"] != "lobby" or room["host_id"] == player_id:
            raise HTTPException(409, "Readiness response unavailable.")
        result = c.execute("UPDATE players SET ready=?,readiness_request=? WHERE id=? AND room_code=? AND readiness_request='requested'", (int(done), '' if done else 'waiting', player_id, code))
        if not result.rowcount:
            raise HTTPException(409, "No pending request.")
    await broadcast(code)
    return {"ok": True}


class ProfileInput(BaseModel):
    organization: str = Field(default = "", max_length = 50)
    name: str = Field(default = "", max_length = 20)
    email: str = Field(default = "", max_length = 254)
    password: str = Field(default = "", max_length = 128)
    avatar: str = Field(default = "🙂", max_length = 12)

def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt = bytes.fromhex(salt), n = 16384, r = 8, p = 1).hex()

def public_profile(row):
    return {k: row[k] for k in ("id", "name", "avatar", "guest", "token", "organization", "team_color", "team_logo")}

@app.post("/api/profile/{mode}")
def profile_create(mode: str, payload: ProfileInput, takeover: bool = False, x_last_raise_client: str = Header(default="")):
    email = payload.email.strip().lower()
    with db() as c:
        if mode == "login":
            row = c.execute("SELECT * FROM accounts WHERE email=?", (email,)).fetchone()
            if not row or not row["password"] or not row["salt"] or not hmac.compare_digest(row["password"], password_hash(payload.password, row["salt"])):
                raise HTTPException(401, "Invalid email or password.")
            if not takeover or not x_last_raise_client:
                verify_client(row, x_last_raise_client)
            token = secrets.token_urlsafe(32)
            c.execute("UPDATE accounts SET token=?,active_client=? WHERE id=?", (token, client_digest(x_last_raise_client), row["id"]))
            return profile_with_room(c, row["id"])
        if mode not in ("guest", "signup"):
            raise HTTPException(404, "Unknown action")
        name = clean_name(payload.name)
        if mode == "signup" and ("@" not in email or len(payload.password) < 8):
            raise HTTPException(400, "Enter an email and a password of at least 8 characters.")
        if mode == "signup" and c.execute("SELECT 1 FROM accounts WHERE email=?", (email,)).fetchone():
            raise HTTPException(409, "Email already registered.")
        uid, token, salt = secrets.token_urlsafe(12), secrets.token_urlsafe(32), secrets.token_hex(16)
        c.execute("INSERT INTO accounts(id,name,email,salt,password,token,avatar,guest) VALUES(?,?,?,?,?,?,?,?)", (uid, name, email if mode == "signup" else None, salt, password_hash(payload.password, salt) if mode == "signup" else None, token, payload.avatar, int(mode == "guest")))
        c.execute("UPDATE accounts SET organization=?,active_client=? WHERE id=?", (" ".join(payload.organization.split()), client_digest(x_last_raise_client), uid))
        return public_profile(c.execute("SELECT * FROM accounts WHERE id=?", (uid,)).fetchone())

def profile_with_room(c, uid):
    result = public_profile(c.execute("SELECT * FROM accounts WHERE id=?", (uid,)).fetchone())
    room = c.execute("SELECT room_code, id, token FROM players WHERE account_id=? AND left_room=0 AND expires_at>datetime('now') ORDER BY joined_at DESC LIMIT 1", (uid,)).fetchone()
    if room:
        result["room_session"] = {"roomCode": room["room_code"], "playerId": room["id"], "token": room["token"]}
    return result

@app.post("/api/session/claim")
def claim_session(takeover: bool = False, authorization: str = Header(default=""), x_last_raise_client: str = Header(default="")):
    if not x_last_raise_client:
        raise HTTPException(400, "Screen credential required.")
    with db() as c:
        row = account_session(c, authorization, x_last_raise_client, lock=True, claim=True, takeover=takeover)
        return profile_with_room(c, row["id"])

@app.post("/api/rooms/{code}/claim")
def claim_room(code: str, takeover: bool = False, authorization: str = Header(default=""), x_last_raise_client: str = Header(default="")):
    digest = client_digest(x_last_raise_client)
    if not digest:
        raise HTTPException(400, "Screen credential required.")
    with db(code.upper()) as c:
        row = c.execute("SELECT * FROM players WHERE room_code=? AND token=? AND left_room=0 AND expires_at>datetime('now')", (code.upper(), authorization.removeprefix("Bearer "))).fetchone()
        if not row:
            raise HTTPException(401, "Invalid player session.")
        if row["account_id"]:
            # A room credential alone cannot take over an account.
            player_session(c, code.upper(), row["token"], x_last_raise_client)
            owner = c.execute("SELECT active_client FROM accounts WHERE id=?", (row["account_id"],)).fetchone()
            if not owner or not owner["active_client"]:
                raise HTTPException(401, "Sign in again to resume your account.")
        else:
            if not takeover:
                verify_client(row, x_last_raise_client)
            c.execute("UPDATE players SET active_client=? WHERE id=?", (digest, row["id"]))
        return {"roomCode": row["room_code"], "playerId": row["id"], "token": row["token"]}

@app.get("/api/profile")
def profile_get(authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    with db(readonly=True) as c:
        return public_profile(account_session(c, authorization, x_last_raise_client))

@app.post("/api/profile/logout")
def profile_logout(authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    with db() as c:
        row = account_session(c, authorization, x_last_raise_client, lock=True)
        # End ownership without leaving a false "active screen" after sign-out.
        # Rotate any remaining room credentials before clearing the controller.
        for player in c.execute("SELECT id FROM players WHERE account_id=? AND left_room=0", (row["id"],)).fetchall():
            c.execute("UPDATE players SET token=? WHERE id=?", (secrets.token_urlsafe(32), player["id"]))
        c.execute("UPDATE accounts SET token=?,active_client='' WHERE id=?", (secrets.token_urlsafe(32), row["id"]))
    return {"ok":True}

class OrganizationInput(BaseModel):
    organization: str = Field(default = "", max_length = 50)

@app.patch("/api/profile/organization")
def profile_organization(payload: OrganizationInput, authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    with db() as c:
        row = account_session(c, authorization, x_last_raise_client, lock=True)
        c.execute("UPDATE accounts SET organization=? WHERE id=?", (" ".join(payload.organization.split()), row["id"]))
        return public_profile(c.execute("SELECT * FROM accounts WHERE id=?", (row["id"],)).fetchone())

class ChatInput(BaseModel):
    message: str = Field(min_length = 1, max_length = 300)

class ReactionInput(BaseModel):
    emoji: str = Field(max_length=8)


@app.post("/api/rooms/{code}/reaction")
@cloud_threaded
async def reaction_send(code: str, payload: ReactionInput, player_id: str = Depends(authenticate)):
    if payload.emoji not in REACTION_EMOJIS:
        raise HTTPException(400, "Choose one of the six available reactions.")
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT status,reaction_events,starts_at FROM rooms WHERE code=?", (code,)).fetchone()
        if room["status"] not in ("live", "paused") or start_remaining_ms(room):
            raise HTTPException(409, "Reactions are available during the auction.")
        now = now_utc()
        events = fresh_reactions(room["reaction_events"], now)
        if any(event["player_id"] == player_id and
               (now - datetime.fromisoformat(event["created_at"])).total_seconds() < 1.2
               for event in events):
            raise HTTPException(429, "Give your reaction a moment.")
        name = c.execute("SELECT name FROM players WHERE id=?", (player_id,)).fetchone()["name"]
        event = {"id": secrets.token_urlsafe(9), "player_id": player_id, "name": name,
                 "emoji": payload.emoji, "created_at": iso(now)}
        events.append(event)
        c.execute("UPDATE rooms SET reaction_events=? WHERE code=?", (json.dumps(events[-24:]), code))
    await broadcast(code)
    return {"ok": True, "reaction": event}


@app.post("/api/rooms/{code}/chat")
@cloud_threaded
async def chat_send(code: str, payload: ChatInput, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        member = c.execute("SELECT name,organization FROM players WHERE id=?", (player_id,)).fetchone()
        c.execute("INSERT INTO chat(room_code,name,message,created_at,organization) VALUES(?,?,?,?,?)", (code, member["name"], clean_name(payload.message), iso(now_utc()), member["organization"]))
    await broadcast(code)
    return {"ok":True}

@app.post("/api/rooms/{code}/control/{action}")
@cloud_threaded
async def room_control(code: str, action: str, target: str = "", generation: Optional[int] = None, player_id: str = Depends(authenticate)):
    code = code.upper()
    next_id = None
    revoked = None
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if room["host_id"] != player_id:
            raise HTTPException(403, "Host only.")
        if action in ("transfer", "remove"):
            member = c.execute("SELECT * FROM players WHERE room_code=? AND id=?", (code, target)).fetchone()
            if not member or member["left_room"] or target == player_id:
                raise HTTPException(400, "Choose another member.")
            if action == "transfer":
                c.execute("UPDATE rooms SET host_id=?,rematch_open=0 WHERE code=?", (target, code))
            else:
                if room["status"] != "lobby":
                    raise HTTPException(409, "Remove members before starting the auction.")
                revoked = member["token"]
                c.execute("DELETE FROM items WHERE owner_id=? AND room_code=?", (target, code))
                c.execute("DELETE FROM players WHERE id=?", (target,))
        elif action == "end" and room["status"] in ("live", "paused"):
            if generation != room["generation"]:
                raise HTTPException(409, "Auction has changed. Please refresh and try again.")
            # The room transaction serializes bid, timer and host actions.
            # Honor the valid current bid, but do not open another item.
            live = c.execute("SELECT id FROM items WHERE room_code=? AND status='live'", (code,)).fetchone()
            if live:
                bids = active_bids(c, live["id"])
                if bids:
                    settle_winner(c, live["id"], bids[0])
            c.execute("UPDATE items SET status='unsold',winner_id=NULL,final_price=NULL,winner_balance=NULL WHERE room_code=? AND status!='sold'", (code,))
            c.execute("UPDATE rooms SET status='finished',starts_at='',reaction_events='[]',auction_ends_at=NULL,paused_seconds=0,rematch_open=0 WHERE code=?", (code,))
            archive_room(c, code)
        elif action == "pause" and room["status"] == "live":
            if start_remaining_ms(room):
                raise HTTPException(409, "Wait for the starting countdown.")
            remaining = (datetime.fromisoformat(room["auction_ends_at"]) - now_utc()).total_seconds()
            if remaining <= 0:
                raise HTTPException(409, "Item is closing.")
            c.execute("UPDATE rooms SET status='paused',paused_seconds=? WHERE code=?", (remaining, code))
        elif action == "resume" and room["status"] == "paused":
            c.execute("UPDATE rooms SET status='live',auction_ends_at=? WHERE code=?", (iso(now_utc() + timedelta(seconds = room["paused_seconds"])), code))
            next_id = c.execute("SELECT id FROM items WHERE room_code=? AND status='live'", (code,)).fetchone()[0]
        else:
            raise HTTPException(409, "Action unavailable.")
    if revoked:
        for ws in list(connections.get(code, set())):
            if ws.query_params.get("token") == revoked:
                connections[code].discard(ws)
                await ws.close(code = 1008)
    if action in ("pause", "end") and code in timers:
        timers[code].cancel()
    if next_id:
        start_clock(code, next_id)
    await broadcast(code)
    return {"ok": True, "state": snapshot(code)}


@app.get("/api/auth/google/config")
def google_config(request: Request, response: Response):
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    nonce = secrets.token_urlsafe(32)
    response.headers["Cache-Control"] = "no-store"
    if client_id:
        response.set_cookie("google_nonce", nonce, httponly = True, secure = os.getenv("BIDMATE_PUBLIC") == "1" or request.url.scheme == "https", samesite = "strict", max_age = 300)
    return {"client_id": client_id, "nonce": nonce if client_id else ""}

class GoogleCredential(BaseModel):
    credential: str = Field(min_length = 1, max_length = 12000)

def verify_google(credential, client_id):
    from google.oauth2 import id_token
    from google.auth.transport.requests import Request as GoogleRequest
    return id_token.verify_oauth2_token(credential, GoogleRequest(), client_id)

@app.post("/api/auth/google")
def google_login(payload: GoogleCredential, request: Request, response: Response, takeover: bool = False, x_last_raise_client: str = Header(default="")):
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not client_id:
        raise HTTPException(503, "Google sign-in is not configured.")
    try:
        claims = verify_google(payload.credential, client_id)
    except Exception:
        raise HTTPException(401, "Google verification failed. Please try again.")
    nonce = request.cookies.get("google_nonce", "")
    if not nonce or not hmac.compare_digest(nonce, str(claims.get("nonce", ""))) or claims.get("email_verified") is not True or not claims.get("sub") or not claims.get("email"):
        raise HTTPException(401, "Google identity could not be verified.")
    email = claims["email"].strip().lower()
    subject = claims["sub"]
    token = secrets.token_urlsafe(32)
    with db() as c:
        row = c.execute("SELECT a.* FROM accounts a JOIN google_accounts g ON g.account_id=a.id WHERE g.subject=?", (subject,)).fetchone()
        if row:
            uid = row["id"]
            if not takeover or not x_last_raise_client:
                verify_client(row, x_last_raise_client)
            c.execute("UPDATE accounts SET token=?,active_client=? WHERE id=?", (token, client_digest(x_last_raise_client), uid))
        else:
            if c.execute("SELECT 1 FROM accounts WHERE email=?", (email,)).fetchone():
                raise HTTPException(409, "This email already has an account. Use your existing login.")
            uid = secrets.token_urlsafe(12)
            name = (str(claims.get("name") or email.split("@")[0]).strip() or "Player")[:20]
            c.execute("INSERT INTO accounts(id,name,email,salt,password,token,avatar,guest) VALUES(?,?,?,?,?,?,?,?)", (uid, name, email, None, None, token, "🙂", 0))
            c.execute("INSERT INTO google_accounts VALUES(?,?)", (subject, uid))
        c.execute("UPDATE accounts SET active_client=? WHERE id=?", (client_digest(x_last_raise_client), uid))
        result = profile_with_room(c, uid)
    response.delete_cookie("google_nonce")
    response.headers["Cache-Control"] = "no-store"
    return result


import json, re

def room_password(value):
    if not value:
        return ""
    salt = secrets.token_hex(16)
    return salt + ":" + password_hash(value, salt)

def check_room_password(value, stored):
    salt, digest = stored.split(":", 1)
    return hmac.compare_digest(password_hash(value, salt), digest)

def link_account(c, pid, authorization, client):
    if authorization.removeprefix("Bearer "):
        account = account_session(c, authorization, client, lock=True, claim=True)
        if c.execute("SELECT 1 FROM players WHERE account_id=? AND id!=? AND left_room=0 AND expires_at>datetime('now')", (account["id"], pid)).fetchone():
            raise HTTPException(409, "You already have an auction room. Return to it or leave it first.")
        c.execute("UPDATE players SET account_id=?,team_color=?,team_logo=? WHERE id=?", (account["id"], account["team_color"], account["team_logo"], pid))
        return account["id"]
    if client:
        c.execute("UPDATE players SET active_client=? WHERE id=?", (client_digest(client), pid))
    return pid


class TeamStyle(BaseModel):
    color: str = Field(pattern = r"^#[0-9a-fA-F]{6}$")
    logo: str = Field(default = "", max_length = 100000)

@app.patch("/api/team-style")
def team_style(payload: TeamStyle, authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    if payload.logo and not re.fullmatch(r"data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+", payload.logo):
        raise HTTPException(400, "Choose a PNG, JPEG or WebP image")
    with db() as c:
        row = account_session(c, authorization, x_last_raise_client, lock=True)
        c.execute("UPDATE accounts SET team_color=?,team_logo=? WHERE id=?", (payload.color, payload.logo, row[0]))
        return public_profile(c.execute("SELECT * FROM accounts WHERE id=?", (row[0],)).fetchone())

def archive_room(c, code):
    room = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
    for p in c.execute("SELECT * FROM players WHERE room_code=? AND account_id!=''", (code,)).fetchall():
        won = c.execute("SELECT name,final_price FROM items WHERE room_code=? AND winner_id=?", (code, p["id"])).fetchall()
        summary = dict(code = code, mode = room["mode"], generation = room["generation"], currency = room["currency"], won = len(won), spent = sum(x[1] for x in won), balance = p["balance"], items = [dict(x) for x in won])
        c.execute("INSERT OR REPLACE INTO auction_archive VALUES(?,?,?,?)", (code, room["generation"], p["account_id"], json.dumps(summary)))

@app.get("/api/dashboard")
def dashboard(authorization: str = Header(default = ""), x_last_raise_client: str = Header(default="")):
    with db() as c:
        p = account_session(c, authorization, x_last_raise_client)
        return [json.loads(x[0]) for x in c.execute("SELECT summary FROM auction_archive WHERE account_id=? ORDER BY rowid DESC", (p[0],))]

@app.post("/api/rooms/{code}/presence")
@cloud_threaded
async def heartbeat(code: str, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code) as c:
        require_member(c, code, player_id)
        c.execute("UPDATE players SET last_seen=? WHERE id=?", (iso(now_utc()), player_id))
    return {"ok": True}


@app.post("/api/rooms/{code}/leave")
@cloud_threaded
async def leave_room(code: str, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        r = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        c.execute("UPDATE players SET left_room=1,ready=0,rematch_response='declined' WHERE id=?", (player_id,))
        if r["host_id"] == player_id:
            candidates = [p for p in room_members(c, code) if not p["left_room"]]
            candidates.sort(key=lambda p: presence(p) != "online")
            if candidates:
                c.execute("UPDATE rooms SET host_id=?,rematch_open=0 WHERE code=?", (candidates[0]["id"], code))
        if r["status"] == "finished" and sum(not p["left_room"] for p in room_members(c, code)) < 2:
            c.execute("UPDATE rooms SET rematch_open=0,rematch_requester='' WHERE code=?", (code,))
        if r["status"] == "lobby":
            c.execute("DELETE FROM items WHERE owner_id=? AND room_code=?", (player_id, code))
            c.execute("DELETE FROM players WHERE id=?", (player_id,))
            if not room_members(c, code):
                c.execute("DELETE FROM chat WHERE room_code=?", (code,))
                c.execute("DELETE FROM rooms WHERE code=?", (code,))
    await broadcast(code)
    return {"ok": True}


@app.post("/api/rooms/{code}/rematch/request")
@cloud_threaded
async def request_rematch(code: str, generation: int, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        r = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if r["status"] != "finished" or r["generation"] != generation or r["rematch_open"]:
            raise HTTPException(409, "Rematch request unavailable.")
        if sum(presence(p) == "online" for p in room_members(c, code)) < 2:
            raise HTTPException(409, "At least two online players are needed for a rematch.")
        c.execute("UPDATE rooms SET rematch_open=1,rematch_requester=? WHERE code=?", (player_id, code))
        c.execute("UPDATE players SET rematch_response='pending' WHERE room_code=? AND left_room=0", (code,))
        c.execute("UPDATE players SET rematch_response='accepted' WHERE id=?", (player_id,))
    await broadcast(code)
    return {"state": snapshot(code)}


@app.post("/api/rooms/{code}/rematch/respond")
@cloud_threaded
async def respond_rematch(code: str, generation: int, accept: bool, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        r = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if r["status"] != "finished" or r["generation"] != generation or not r["rematch_open"]:
            raise HTTPException(409, "Rematch response unavailable.")
        c.execute("UPDATE players SET rematch_response=?,last_seen=? WHERE id=?", ("accepted" if accept else "declined", iso(now_utc()), player_id))
    await broadcast(code)
    return {"state": snapshot(code)}


@app.post("/api/rooms/{code}/rematch")
@cloud_threaded
async def rematch(code: str, generation: int, player_id: str = Depends(authenticate)):
    code = code.upper()
    with db(code, changed=True) as c:
        require_member(c, code, player_id)
        r = c.execute("SELECT * FROM rooms WHERE code=?", (code,)).fetchone()
        if r["host_id"] != player_id:
            raise HTTPException(403, "Host only")
        if r["status"] != "finished" or r["generation"] != generation or not r["rematch_open"]:
            raise HTTPException(409, "Request rematch confirmations first.")
        confirmed = {p["id"] for p in room_members(c, code) if presence(p) == "online" and p["rematch_response"] == "accepted"}
        # A transferred host must explicitly request/accept a new round before starting.
        if player_id not in confirmed or len(confirmed) < 2:
            raise HTTPException(409, "At least two online, confirmed players including the host are required.")
        archive_room(c, code)
        # New item IDs prevent delayed requests from affecting a rematch.
        for i in c.execute("SELECT id FROM items WHERE room_code=?", (code,)).fetchall():
            c.execute("DELETE FROM bids WHERE item_id=?", (i[0],))
            c.execute("DELETE FROM item_passes WHERE item_id=?", (i[0],))
            c.execute("UPDATE items SET id=?,status='pending',winner_id=NULL,final_price=NULL,winner_balance=NULL WHERE id=?", (secrets.token_urlsafe(12), i[0]))
        for p in room_members(c, code):
            if p["id"] not in confirmed:
                c.execute("DELETE FROM items WHERE room_code=? AND owner_id=?", (code, p["id"]))
                c.execute("DELETE FROM players WHERE id=?", (p["id"],))
        c.execute("UPDATE players SET balance=?,ready=0,readiness_request='',rematch_response='' WHERE room_code=?", (r["starting_coins"], code))
        c.execute("UPDATE rooms SET status='lobby',rematch_open=0,rematch_requester='',starts_at='',reaction_events='[]',round=1,generation=generation+1,created_at=?,auction_ends_at=NULL WHERE code=?", (iso(now_utc()), code))
    await broadcast(code)
    return {"state":snapshot(code)}

@app.get("/sw.js")
def service_worker():
    return FileResponse(BASE / "static" / "sw.js", media_type = "application/javascript", headers = {"Cache-Control":"no-cache"})
