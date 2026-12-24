from datetime import timedelta
from fastapi.testclient import TestClient
import main


def setup_room(client, names=("Host", "Friend", "Third")):
    result = client.post("/api/rooms", json={"name": names[0], "duration": 60}).json()
    code = result["code"]
    path = "/api/rooms/" + code
    members = [result] + [client.post(path + "/join", json={"name": n}).json() for n in names[1:]]
    headers = [{"Authorization": "Bearer " + p["token"]} for p in members]
    return code, path, members, headers


def test_disconnect_reconnect_and_lobby_departure(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "presence.db")
    main.init_db()
    with TestClient(main.app) as client:
        code, path, people, (h, j, k) = setup_room(client)
        with main.db() as db:
            db.execute("UPDATE players SET last_seen=? WHERE id=?", (main.iso(main.now_utc()-timedelta(seconds=25)), people[1]["player_id"]))
            db.execute("UPDATE players SET last_seen=? WHERE id=?", (main.iso(main.now_utc()-timedelta(seconds=70)), people[2]["player_id"]))
        assert [p["presence"] for p in client.get(path, headers=h).json()["players"]] == ["online","reconnecting","offline"]
        assert client.post(path+"/presence", headers=k).status_code == 200
        assert client.get(path, headers=h).json()["players"][2]["presence"] == "online"
        assert client.post(path+"/items",headers=j,json={"name":"Friend item","min_bid":100}).status_code == 200
        assert client.post(path+"/leave",headers=j).status_code == 200
        assert client.get(path,headers=j).status_code == 401
        assert client.post(path+"/presence",headers=j).status_code == 401
        state=client.get(path,headers=h).json()
        assert len(state["players"]) == 2 and not state["items"]
        assert client.post(path+"/leave",headers=h).status_code == 200
        assert client.get(path,headers=k).json()["room"]["host_id"] == people[2]["player_id"]


def test_departed_leader_keeps_bid_and_rematch_requires_consent(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "rematch.db")
    main.init_db()
    with TestClient(main.app) as client:
        code,path,people,(h,j,k)=setup_room(client)
        assert client.post(path+"/items",headers=h,json={"name":"Prize","min_bid":100}).status_code == 200
        for header in (h,j,k):
            assert client.post(path+"/ready?value=true",headers=header).status_code == 200
        state=client.post(path+"/start",headers=h).json()["state"]
        item=state["items"][0]["id"]
        q=f"?item_id={item}&round_no=1"
        assert client.post(path+"/bid"+q+"&amount=100",headers=j).status_code == 200
        assert client.post(path+"/leave",headers=j).status_code == 200
        state=client.get(path,headers=h).json()
        assert state["players"][1]["presence"]=="left"
        assert state["items"][0]["current_bidder_id"]==people[1]["player_id"]
        assert client.post(path+"/bid"+q+"&amount=150",headers=j).status_code==401
        assert client.post(path+"/pass"+q,headers=k).status_code == 200
        state=client.post(path+"/pass"+q,headers=h).json()["state"]
        assert state["room"]["status"]=="finished"
        assert state["purchases"][0]["winner_id"]==people[1]["player_id"]
        assert client.post(path+"/rematch?generation=1",headers=h).status_code==409
        assert client.post(path+"/rematch/request?generation=1",headers=k).status_code==200
        assert client.post(path+"/rematch/request?generation=1",headers=h).status_code==409
        assert client.post(path+"/rematch/respond?generation=1&accept=true",headers=h).status_code==200
        assert client.post(path+"/rematch/respond?generation=1&accept=false",headers=k).status_code==200
        assert client.post(path+"/rematch?generation=1",headers=h).status_code==409
        assert client.post(path+"/rematch/respond?generation=0&accept=true",headers=k).status_code==409
        assert client.post(path+"/rematch/respond?generation=1&accept=false",headers=k).status_code==200
        assert client.post(path+"/rematch?generation=1",headers=h).status_code==409
        assert client.post(path+"/rematch/respond?generation=1&accept=true",headers=k).status_code==200
        with main.db() as db:
            db.execute("UPDATE players SET last_seen=? WHERE id=?", (main.iso(main.now_utc()-timedelta(seconds=60)), people[2]["player_id"]))
        assert client.post(path+"/rematch?generation=1",headers=h).status_code==409
        assert client.post(path+"/presence",headers=k).status_code==200
        state=client.post(path+"/rematch?generation=1",headers=h).json()["state"]
        assert state["room"]["generation"]==2 and state["room"]["status"]=="lobby"
        assert {p["id"] for p in state["players"]}=={people[0]["player_id"],people[2]["player_id"]}
        assert all(p["balance"]==1000 and not p["ready"] for p in state["players"])
        assert state["items"][0]["id"]!=item
        assert client.post(path+"/rematch/respond?generation=1&accept=true",headers=k).status_code==409
