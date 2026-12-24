"""Exercise room size and concurrent bid correctness on a test server.

Creates one synthetic room. Run against a disposable test database/branch.
"""
from concurrent.futures import ThreadPoolExecutor
import sys
from time import perf_counter, sleep

import httpx

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
with httpx.Client(base_url=base, timeout=30, trust_env=False) as client:
    def bearer(player):
        return {"Authorization": "Bearer " + player["token"]}

    host = client.post("/api/rooms", json={"name": "ConcurrentHost", "duration": 60}).raise_for_status().json()
    path = "/api/rooms/" + host["code"]
    with ThreadPoolExecutor(max_workers=8) as pool:
        joined = list(pool.map(lambda i: client.post(path + "/join", json={"name": f"Member{i}"}), range(8)))
    assert sum(r.status_code == 200 for r in joined) == 7, [r.status_code for r in joined]
    assert all(r.status_code < 500 for r in joined)
    players = [host] + [r.json() for r in joined if r.status_code == 200]
    print("PASS: 8-player room limit under concurrent joins")
    client.post(path + "/items", headers=bearer(host), json={"name": "Concurrency item", "min_bid": 100}).raise_for_status()
    with ThreadPoolExecutor(max_workers=8) as pool:
        ready = list(pool.map(lambda p: client.post(path + "/ready?value=true", headers=bearer(p)), players))
    for r in ready:
        r.raise_for_status()
    state = client.post(path + "/start", headers=bearer(host)).raise_for_status().json()["state"]
    item = state["items"][0]
    sleep(state.get("start_remaining_ms", 0) / 1000 + .15)
    start = perf_counter()
    with ThreadPoolExecutor(max_workers=8) as pool:
        bids = list(pool.map(lambda p: client.post(path + "/bid", headers=bearer(p), params={"amount": 100, "item_id": item["id"], "round_no": 1}), players))
    elapsed = perf_counter() - start
    assert sum(r.status_code == 200 for r in bids) == 1, [r.status_code for r in bids]
    assert all(r.status_code < 500 for r in bids)
    state = client.get(path, headers=bearer(host)).raise_for_status().json()
    assert state["items"][0]["current_bid"] == 100
    assert len(state["items"][0]["bids"]) == 1
    print(f"PASS: exactly one of eight equal simultaneous bids accepted ({elapsed:.2f}s total)")
    print("Concurrency smoke passed; synthetic room:", host["code"])
