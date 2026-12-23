from fastapi.testclient import TestClient
import main


def headers(member):
    return {"Authorization": "Bearer " + member["token"]}


def start(client, names):
    profile = client.post("/api/profile/guest", json={"name": "Host"}).json()
    host = client.post("/api/rooms", headers=headers(profile),
                       json={"name": "Host", "duration": 60}).json()
    path = "/api/rooms/" + host["code"]
    guest = client.post(path + "/join", json={"name": "Guest"}).json()
    h, g = headers(host), headers(guest)
    for name in names:
        assert client.post(path+"/items", headers=h,
                           json={"name": name, "min_bid":100}).status_code == 200
    assert client.post(path+"/control/end?generation=1",headers=h).status_code == 409
    for header in (h,g):
        assert client.post(path+"/ready?value=true",headers=header).status_code == 200
    state=client.post(path+"/start",headers=h).json()["state"]
    return path, h, g, profile, state


def test_end_auction_preserves_completed_wins_and_settles_current_bid(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path/"end.db")
    main.init_db()
    with TestClient(main.app) as client:
        path,h,g,profile,state=start(client,["First","Second","Third"])
        first=state["items"][0]["id"]
        q=f"?item_id={first}&round_no=1"
        assert client.post(path+"/bid"+q+"&amount=100",headers=h).status_code == 200
        assert client.post(path+"/pass"+q,headers=g).status_code == 200
        state=client.get(path,headers=h).json()
        second=next(i["id"] for i in state["items"] if i["status"]=="live")
        q=f"?item_id={second}&round_no=1"
        assert client.post(path+"/bid"+q+"&amount=150",headers=h).status_code == 200
        assert client.post(path+"/control/end?generation=1",headers=g).status_code == 403
        assert client.post(path+"/control/end?generation=0",headers=h).status_code == 409
        assert client.post(path+"/control/end",headers=h).status_code == 409
        assert client.post(path+"/control/end?generation=1",headers=h).status_code == 200
        result=client.get(path,headers=g).json()
        assert result["room"]["status"]=="finished"
        assert result["auction_remaining"] is None
        assert [i["status"] for i in result["items"]]==["sold","sold","unsold"]
        assert [x["final_price"] for x in result["purchases"]]==[100,150]
        assert result["players"][0]["balance"]==750
        assert client.post(path+"/control/end?generation=1",headers=h).status_code == 409
        assert client.post(path+"/bid"+q+"&amount=200",headers=g).status_code == 400
        history=client.get("/api/dashboard",headers=headers(profile)).json()
        assert len(history)==1 and history[0]["spent"]==250
        assert client.post(path+"/rematch/request?generation=1",headers=h).status_code==200


def test_end_paused_without_bid_marks_items_unsold(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path/"paused.db")
    main.init_db()
    with TestClient(main.app) as client:
        path,h,g,profile,state=start(client,["One","Two"])
        assert client.post(path+"/control/pause",headers=h).status_code==200
        result=client.post(path+"/control/end?generation=1",headers=h).json()["state"]
        assert result["room"]["status"]=="finished"
        assert not result["purchases"]
        assert all(x["status"]=="unsold" for x in result["items"])
        assert all(p["balance"]==1000 for p in result["players"])
        assert client.post(path+"/control/resume",headers=h).status_code==409
