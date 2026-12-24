"""Test a running Last Raise cloud backend with synthetic guest data.

Usage: python scripts/smoke_cloud.py http://127.0.0.1:8000
Creates one test room and two guest profiles; leaves them for inspection.
Use a dedicated Neon test database/branch, never a live player's room.
"""
import json
import sys
import time
from urllib.parse import urlsplit
from uuid import uuid4

import httpx
from websockets.sync.client import connect

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
socket_base = (sys.argv[2] if len(sys.argv) > 2 else base).rstrip("/")
suffix = uuid4().hex[:6]
with httpx.Client(base_url=base, timeout=20, trust_env=False) as client:
    def request(method, path, headers=None, **kwargs):
        response = client.request(method, path, headers=headers, **kwargs)
        response.raise_for_status()
        return response.json()

    assert request("GET", "/healthz")["status"] == "ok"
    print("PASS: service health")
    host_profile = request("POST", "/api/profile/guest", json={"name": "SmokeHost" + suffix})
    friend_profile = request("POST", "/api/profile/guest", json={"name": "SmokeFriend" + suffix})
    def bearer(profile):
        return {"Authorization": "Bearer " + profile["token"]}

    host = request("POST", "/api/rooms", headers=bearer(host_profile), json={"name": host_profile["name"], "duration": 5})
    path = "/api/rooms/" + host["code"]
    friend = request("POST", path + "/join", headers=bearer(friend_profile), json={"name": friend_profile["name"]})
    h, j = bearer(host), bearer(friend)
    request("POST", path + "/items", headers=h, json={"name": "Smoke item", "min_bid": 100})
    for headers in (h, j):
        request("POST", path + "/ready?value=true", headers=headers)
    print("PASS: profiles, room, wishlist, readiness")

    parts = urlsplit(socket_base)
    ws_base = ("wss" if parts.scheme == "https" else "ws") + "://" + parts.netloc
    with connect(ws_base + "/ws/" + host["code"] + "?token=" + friend["token"], origin=socket_base, open_timeout=15) as socket:
        initial = json.loads(socket.recv(timeout=15))
        assert initial["type"] == "state"
        state = request("POST", path + "/start", headers=h)["state"]
        iid = state["items"][0]["id"]
        time.sleep(state.get("start_remaining_ms", 0) / 1000 + .15)
        request("POST", path + "/bid", headers=h, params={"item_id": iid, "round_no": 1, "amount": 100})
        limit = time.monotonic() + 25
        saw_bid = False
        while time.monotonic() < limit:
            message = json.loads(socket.recv(timeout=15))
            if message["type"] != "state":
                continue
            state = message["data"]
            if state["items"][0]["current_bid"] == 100:
                saw_bid = True
            if state["room"]["status"] == "finished":
                break
        assert saw_bid and state["room"]["status"] == "finished"
        assert state["purchases"][0]["final_price"] == 100
    print("PASS: WebSocket updates, bid, countdown, settlement")
    history = request("GET", "/api/dashboard", headers=bearer(host_profile))
    assert any(row["code"] == host["code"] and row["won"] == 1 for row in history)
    print("PASS: persistent auction history")
    print("Smoke test passed; synthetic room:", host["code"])
