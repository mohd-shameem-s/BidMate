"""Offline checks for the PostgreSQL adapter and request-driven deadlines."""
from contextlib import contextmanager
import sqlite3
from datetime import timedelta

from fastapi.testclient import TestClient
import main
from cloud_db import Row, sql_for_postgres


def test_postgres_query_translation():
    row = Row({"id": 3, "name": "Shameem"})
    assert row[0] == 3 and row["name"] == "Shameem"
    assert dict(row) == {"id": 3, "name": "Shameem"}
    query = sql_for_postgres("SELECT 1 FROM players WHERE token=? AND expires_at>datetime('now')")
    assert query == "SELECT 1 FROM players WHERE token=%s AND expires_at>CURRENT_TIMESTAMP"
    assert "ON CONFLICT" in sql_for_postgres("INSERT OR REPLACE INTO auction_archive VALUES(?,?,?,?)")
    assert "archive_id DESC" in sql_for_postgres("SELECT summary FROM auction_archive ORDER BY rowid DESC")


def test_shared_deadline_logic_without_background_timer(tmp_path, monkeypatch):
    """Exercise cloud settlement against an isolated SQLite fixture, not Neon."""
    path = tmp_path / "deadline.db"
    monkeypatch.setattr(main, "DB", path)
    main.init_db()

    @contextmanager
    def fixture_db(room=None, *, readonly=False, changed=False):
        conn = sqlite3.connect(path)
        conn.row_factory = sqlite3.Row
        conn.execute("BEGIN IMMEDIATE")
        try:
            yield conn
            if changed:
                conn.execute("UPDATE rooms SET revision=revision+1 WHERE code=?", (room,))
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    monkeypatch.setattr(main, "db", fixture_db)
    monkeypatch.setattr(main, "DATABASE_URL", "fixture")
    monkeypatch.setattr(main, "START_DELAY_SECONDS", 5)
    with TestClient(main.app) as client:
        room = client.post("/api/rooms", json={"name": "Host"}).json()
        path_api = "/api/rooms/" + room["code"]
        host = {"Authorization": "Bearer " + room["token"]}
        friend = client.post(path_api + "/join", json={"name": "Friend"}).json()
        member = {"Authorization": "Bearer " + friend["token"]}
        assert client.post(path_api + "/items", headers=host, json={"name": "Test", "min_bid": 100}).status_code == 200
        for headers in (host, member):
            assert client.post(path_api + "/ready?value=true", headers=headers).status_code == 200
        state = client.post(path_api + "/start", headers=host).json()["state"]
        assert not main.timers
        revision = state["room"]["revision"]
        update, status = main.cloud_room_update(room["code"], friend["token"], revision)
        assert status == "live" and update["type"] == "timer"
        assert 0 < update["start_remaining_ms"] <= 5000
        with fixture_db() as db:
            db.execute("UPDATE rooms SET starts_at=? WHERE code=?", (main.iso(main.now_utc()-timedelta(seconds=1)), room["code"]))
        update, _ = main.cloud_room_update(room["code"], friend["token"], revision)
        assert update["start_remaining_ms"] == 0
        assert main.cloud_room_update(room["code"], "invalid", revision) == (None, None)
        before_pause = revision
        assert client.post(path_api + "/control/pause", headers=host).status_code == 200
        poll = client.get(path_api + "/sync", headers=member, params={"revision": before_pause})
        assert poll.status_code == 200 and poll.headers["cache-control"] == "no-store"
        assert poll.json()["transport"] == "http"
        paused = poll.json()["data"]
        assert paused["room"]["status"] == "paused"
        assert paused["room"]["revision"] > before_pause
        assert client.post(path_api + "/control/resume", headers=host).status_code == 200
        recovered = client.get(path_api + "/sync", headers=member, params={"revision": paused["room"]["revision"]}).json()
        assert recovered["data"]["room"]["status"] == "live"
        assert client.get(path_api + "/sync").status_code == 401
        assert client.get(path_api + "/sync", headers={"Authorization": "Bearer wrong"}).status_code == 401
        item = state["items"][0]["id"]
        assert client.post(path_api + f"/bid?item_id={item}&round_no=1&amount=100", headers=host).status_code == 200
        update, _ = main.cloud_room_update(room["code"], friend["token"], revision)
        assert update["type"] == "state"
        assert update["data"]["room"]["revision"] > revision
        with fixture_db() as db:
            db.execute("UPDATE rooms SET auction_ends_at=? WHERE code=?", (main.iso(main.now_utc() - timedelta(seconds=1)), room["code"]))
        state = client.get(path_api + "/sync", headers=member).json()["data"]
        assert state["room"]["status"] == "finished"
        assert state["purchases"][0]["final_price"] == 100
        assert client.get(path_api, headers=host).json()["purchases"] == state["purchases"]
