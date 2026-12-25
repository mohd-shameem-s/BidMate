"""Two-player HTTP recovery regression against a DISPOSABLE local/preview database.

No WebSocket connections are used. Synthetic room, two items and two players.
Never run against a database containing real players' active games.
"""
import sys
import time
from uuid import uuid4
from secrets import token_hex
import httpx

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
suffix = uuid4().hex[:6]

with httpx.Client(base_url=base, timeout=15, headers={"X-Last-Raise-Client":token_hex(32)}) as host, httpx.Client(base_url=base, timeout=15, headers={"X-Last-Raise-Client":token_hex(32)}) as guest:
    def req(client, method, path, headers=None, **kwargs):
        response = client.request(method, path, headers=headers, **kwargs)
        response.raise_for_status()
        return response.json()

    assert req(host, "GET", "/healthz") == {"status": "ok", "version": "1.2.1"}
    room = req(host, "POST", "/api/rooms", json={"name": "TestHost"+suffix, "duration": 40})
    path = "/api/rooms/" + room["code"]
    friend = req(guest, "POST", path + "/join", json={"name": "TestGuest"+suffix})
    h = {"Authorization": "Bearer " + room["token"]}
    g = {"Authorization": "Bearer " + friend["token"]}
    def poll(client, headers, revision=None):
        params = {} if revision is None else {"revision": revision}
        return req(client, "GET", path + "/sync", headers, params=params)

    def action(name, **params):
        return req(host, "POST", path + "/control/" + name, h, params=params)

    before = poll(guest,g)["data"]["room"]["revision"]
    for name in ("Test item A","Test item B"):
        req(host, "POST", path + "/items", h, json={"name":name, "min_bid":100})
    for client, headers in ((host,h),(guest,g)):
        req(client, "POST", path + "/ready", headers, params={"value":True})
    started = req(host, "POST", path+"/start", h)["state"]
    countdown = poll(guest,g,before)["data"]
    assert countdown["room"]["status"] == "live"
    time.sleep(started["start_remaining_ms"]/1000 + .20)
    if poll(guest,g,countdown["room"]["revision"])["type"] != "timer":
        raise AssertionError("Expected lightweight timer update")
    print("PASS: authenticated countdown and revision-only synchronization")

    first = next(i for i in started["items"] if i["status"] == "live")
    q = {"item_id":first["id"],"round_no":1}
    req(host,"POST",path+"/bid",h,params={**q,"amount":100})
    paused = action("pause")["state"]
    # Guest misses both the bid and pause, then requests an authoritative update.
    time.sleep(5)
    recovered = poll(guest,g,countdown["room"]["revision"])["data"]
    assert recovered["room"]["status"] == "paused"
    assert recovered["auction_remaining"] == paused["auction_remaining"]
    assert next(i for i in recovered["items"] if i["id"] == first["id"])["current_bid"] == 100
    resumed = action("resume")["state"]
    live = poll(guest,g,recovered["room"]["revision"])["data"]
    assert live["room"]["status"] == "live"
    assert live["room"]["revision"] >= resumed["room"]["revision"]
    print("PASS: missed bid and pause recovered; resume synchronized")

    event = req(host,"POST",path+"/reaction",h,json={"emoji":"🔥"})["reaction"]
    synced = poll(guest,g,live["room"]["revision"])["data"]
    assert any(e["id"] == event["id"] for e in synced["reactions"])
    awarded = req(guest,"POST",path+"/pass",g,params=q)["state"]
    assert len(awarded["purchases"]) == 1 and awarded["purchases"][0]["final_price"] == 100
    finished = action("end",generation=awarded["room"]["generation"])["state"]
    final_guest = poll(guest,g,awarded["room"]["revision"])["data"]
    assert final_guest["room"]["status"] == "finished"
    assert final_guest["purchases"] == finished["purchases"]
    assert final_guest["players"][0]["balance"] == finished["players"][0]["balance"]
    print("PASS: reaction, next item, settlement, matching results and balances")
    assert guest.get(path+"/sync", headers={"Authorization":"Bearer invalid"}).status_code == 401
    print("PASS: invalid session rejected")
    print("Synthetic test completed in room", room["code"])
