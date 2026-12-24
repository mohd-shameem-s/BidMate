"""Exercise the new departure/rematch workflow against a disposable test server."""
import json
import sys
import time
from urllib.parse import urlsplit
import httpx
from websockets.sync.client import connect

base = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
other = (sys.argv[2] if len(sys.argv) > 2 else base).rstrip("/")
with httpx.Client(base_url=base, timeout=20, trust_env=False) as client:
    def post(path, p=None, data=None, params=None):
        headers = {"Authorization": "Bearer " + p["token"]} if p else {}
        return client.post(path,headers=headers,json=data,params=params).raise_for_status().json()

    host = post("/api/rooms",data={"name":"PresenceHost","duration":60})
    path = "/api/rooms/" + host["code"]
    friend = post(path+"/join",data={"name":"PresenceFriend"})
    third = post(path+"/join",data={"name":"PresenceThird"})
    post(path+"/items",host,{"name":"Presence prize","min_bid":100})
    for member in (host,friend,third):
        post(path+"/ready",member,params={"value":"true"})
    parts=urlsplit(other)
    url=("wss" if parts.scheme=="https" else "ws")+"://"+parts.netloc
    with connect(url+"/ws/"+host["code"]+"?token="+third["token"],origin=other,open_timeout=15) as ws:
        assert json.loads(ws.recv(timeout=15))["type"]=="state"
        state=post(path+"/start",host)["state"]
        time.sleep(state.get("start_remaining_ms", 0) / 1000 + .15)
        q={"item_id":state["items"][0]["id"],"round_no":1}
        post(path+"/bid",friend,params={**q,"amount":100})
        post(path+"/leave",friend)
        deadline=time.monotonic()+25
        while time.monotonic()<deadline:
            msg=json.loads(ws.recv(timeout=15))
            if msg["type"]=="state" and any(p["id"]==friend["player_id"] and p["presence"]=="left" for p in msg["data"]["players"]):
                assert msg["data"]["items"][0]["current_bidder_id"]==friend["player_id"]
                break
        else:
            raise AssertionError("Departure was not delivered")
        print("PASS: departure visible on WebSocket; valid bid retained")
        post(path+"/pass",host,params=q)
        result=post(path+"/pass",third,params=q)["state"]
        assert result["purchases"][0]["winner_id"]==friend["player_id"]
        post(path+"/rematch/request",host,params={"generation":1})
        post(path+"/rematch/respond",third,params={"generation":1,"accept":"true"})
        result=post(path+"/rematch",host,params={"generation":1})["state"]
        assert result["room"]["generation"]==2
        assert {p["id"] for p in result["players"]}=={host["player_id"],third["player_id"]}
        print("PASS: confirmed members only in the new lobby")
    print("Presence/rematch smoke passed; synthetic room:",host["code"])
