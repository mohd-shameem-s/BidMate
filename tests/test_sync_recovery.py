"""Independent HTTP recovery must work even without any connected WebSocket."""
from fastapi.testclient import TestClient
import main
from test_presence_rematch import setup_room


def test_local_room_sync_without_socket(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "sync.db")
    main.init_db()
    with TestClient(main.app) as client:
        code, path, people, (host, guest) = setup_room(client, ("Host", "Friend"))
        rev = client.get(path + "/sync", headers=guest).json()["data"]["room"]["revision"]
        assert client.post(path + "/items", headers=host, json={"name": "A", "min_bid": 100}).is_success
        for headers in (host, guest):
            assert client.post(path + "/ready?value=true", headers=headers).is_success
        assert client.post(path + "/start", headers=host).is_success
        live = client.get(path + "/sync", headers=guest, params={"revision": rev}).json()
        assert live["transport"] == "websocket"
        state = live["data"]
        assert state["room"]["status"] == "live"
        revision = state["room"]["revision"]
        assert client.get(path + "/sync", headers=guest, params={"revision": revision}).json()["type"] == "timer"
        paused = client.post(path + "/control/pause", headers=host).json()["state"]
        assert paused["room"]["revision"] > revision
        updated = client.get(path + "/sync", headers=guest, params={"revision": revision}).json()
        assert updated["data"]["room"]["status"] == "paused"
        assert client.post(path + "/control/resume", headers=host).is_success
        recovered = client.get(path + "/sync", headers=guest, params={"revision": paused["room"]["revision"]}).json()["data"]
        assert recovered["room"]["status"] == "live"
        assert client.post(path + "/control/end?generation=1", headers=host).is_success
        finished = client.get(path + "/sync", headers=guest, params={"revision": recovered["room"]["revision"]}).json()["data"]
        assert finished["room"]["status"] == "finished"
        assert client.get(path + "/sync").status_code == 401
        assert client.get(path + "/sync", headers={"Authorization": "Bearer invalid"}).status_code == 401
