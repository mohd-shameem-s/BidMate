"""Regression coverage for start gate, ephemeral emoji and two-way rematch."""
from datetime import timedelta
import json
from fastapi.testclient import TestClient
import main
from test_presence_rematch import setup_room


def test_countdown_protects_full_bidding_window_and_reactions(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "start.db")
    monkeypatch.setattr(main, "START_DELAY_SECONDS", 5)
    main.init_db()
    with TestClient(main.app) as client:
        code, path, people, (h, j) = setup_room(client, ("Host", "Friend"))
        assert client.post(path + "/items", headers=h, json={"name": "Prize", "min_bid": 100}).status_code == 200
        for headers in (h, j):
            assert client.post(path + "/ready?value=true", headers=headers).status_code == 200
        st = client.post(path + "/start", headers=h).json()["state"]
        assert 0 < st["start_remaining_ms"] <= 5000
        assert st["auction_remaining"] == 60
        room = st["room"]
        assert (main.datetime.fromisoformat(room["auction_ends_at"]) - main.datetime.fromisoformat(room["starts_at"])).total_seconds() == 60
        q = {"item_id": st["items"][0]["id"], "round_no": 1}
        assert client.post(path + "/bid", headers=h, params={**q, "amount": 100}).status_code == 409
        assert client.post(path + "/pass", headers=j, params=q).status_code == 409
        assert client.post(path + "/control/pause", headers=h).status_code == 409
        assert client.post(path + "/reaction", headers=j, json={"emoji": "🔥"}).status_code == 409
        # Advance only the persisted start gate; keep the item deadline intact.
        with main.db() as db:
            db.execute("UPDATE rooms SET starts_at=? WHERE code=?", (main.iso(main.now_utc()-timedelta(seconds=1)), code))
        assert client.get(path, headers=h).json()["start_remaining_ms"] == 0
        r = client.post(path + "/reaction", headers=j, json={"emoji": "🔥"})
        assert r.status_code == 200
        event = r.json()["reaction"]
        assert client.get(path, headers=h).json()["reactions"] == [event]
        assert client.post(path + "/reaction", headers=j, json={"emoji": "😂"}).status_code == 429
        assert client.post(path + "/reaction", headers=h, json={"emoji": "<script>"}).status_code == 400
        assert client.post(path + "/reaction", json={"emoji": "❤️"}).status_code == 401
        assert client.get(path, headers=h).json()["chat"] == []
        event["created_at"] = main.iso(main.now_utc()-timedelta(seconds=6))
        with main.db() as db:
            db.execute("UPDATE rooms SET reaction_events=? WHERE code=?", (json.dumps([event]), code))
        assert client.get(path, headers=h).json()["reactions"] == []
        assert client.post(path + "/bid", headers=h, params={**q, "amount": 100}).status_code == 200
        assert client.post(path + "/pass", headers=j, params=q).status_code == 200
        assert client.post(path + "/reaction", headers=h, json={"emoji": "❤️"}).status_code == 409
        assert client.post(path + "/rematch/request?generation=1", headers=j).status_code == 200
        st = client.get(path, headers=h).json()
        assert st["room"]["rematch_requester"] == people[1]["player_id"]
        assert st["players"][0]["rematch_response"] == "pending"
        assert client.post(path + "/rematch?generation=1", headers=j).status_code == 403
        assert client.post(path + "/rematch?generation=1", headers=h).status_code == 409
        assert client.post(path + "/rematch/respond?generation=1&accept=true", headers=h).status_code == 200
        st = client.post(path + "/rematch?generation=1", headers=h).json()["state"]
        assert st["room"]["host_id"] == people[0]["player_id"]
        assert st["room"]["generation"] == 2 and st["room"]["rematch_requester"] == ""
        assert st["reactions"] == []
