"""Server integration tests. Run with pytest or python tests/test_session_lobby.py."""
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

os.environ["BIDMATE_TESTING"] = "1"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
import main

A, B, C = "a"*64, "b"*64, "c"*64

def headers(token="", screen=A):
    return {"Authorization": "Bearer " + token, "X-Last-Raise-Client": screen}

class SessionLobbyTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db = patch.object(main, "DB", Path(self.temp.name)/"test.db")
        self.delay = patch.object(main, "START_DELAY_SECONDS", 0)
        self.db.start(); self.delay.start()
        main.init_db()
        self.client = TestClient(main.app)
        self.client.__enter__()

    def tearDown(self):
        self.client.__exit__(None,None,None)
        self.delay.stop(); self.db.stop(); self.temp.cleanup()

    def account(self, name, screen=A, mode="guest", **extra):
        r = self.client.post("/api/profile/"+mode, headers=headers(screen=screen), json={"name":name,**extra})
        self.assertEqual(r.status_code,200,r.text)
        return r.json()

    def create(self, account, screen=A, **extra):
        r = self.client.post("/api/rooms", headers=headers(account["token"],screen), json={"name":account["name"],**extra})
        self.assertEqual(r.status_code,200,r.text)
        room=r.json()
        return room,"/api/rooms/"+room["code"],headers(room["token"],screen)

    def join(self, path, account, screen=C, **extra):
        r=self.client.post(path+"/join",headers=headers(account["token"],screen),json={"name":account["name"],**extra})
        self.assertEqual(r.status_code,200,r.text)
        return r.json(),headers(r.json()["token"],screen)

    def test_guest_duplicate_and_explicit_transfer(self):
        c=self.client
        account=self.account("Host")
        room,path,h=self.create(account)
        old_screen=headers(account["token"],B)
        self.assertEqual(c.post("/api/session/claim",headers=old_screen).status_code,409)
        self.assertEqual(c.get(path+"/sync",headers=headers(room["token"],B)).status_code,409)
        self.assertEqual(c.get(path,headers=headers(room["token"],"")).status_code,409)
        self.assertEqual(c.post(path+"/ready?value=true",headers=headers(room["token"],B)).status_code,409)
        self.assertEqual(c.post(path+"/claim?takeover=true",headers=headers(room["token"],B)).status_code,409)
        self.assertEqual(c.get("/api/profile",headers=headers(account["token"])).status_code,200)
        moved=c.post("/api/session/claim?takeover=true",headers=old_screen)
        self.assertEqual(moved.status_code,200,moved.text)
        self.assertEqual(moved.json()["room_session"]["playerId"],room["player_id"])
        self.assertEqual(c.get(path+"/sync",headers=h).status_code,409)
        self.assertEqual(c.post(path+"/leave",headers=h).status_code,409)
        self.assertEqual(c.post(path+"/presence",headers=h).status_code,409)
        new=headers(room["token"],B)
        self.assertEqual(c.get(path+"/sync",headers=new).status_code,200)
        with self.assertRaises(WebSocketDisconnect):
            with c.websocket_connect("/ws/"+room["code"]+"?token="+room["token"]+"&client="+A):
                pass
        self.assertEqual(c.post("/api/rooms",headers=old_screen,json={"name":"Host"}).status_code,409)
        self.assertEqual(c.post("/api/session/claim",headers=old_screen).status_code,200)
        state=c.get(path,headers=new).json()
        self.assertEqual(len(state["players"]),1)
        self.assertEqual(state["room"]["host_id"],room["player_id"])
        self.assertEqual(state["players"][0]["balance"],1000)

    def test_distinct_same_name_guests_and_live_transfer(self):
        c = self.client
        host = self.account("Shameem")
        friend = self.account("Shameem", C)
        self.assertNotEqual(host["id"], friend["id"])
        room, path, h = self.create(host, duration=60)
        buddy, j = self.join(path, friend)
        self.assertNotEqual(room["player_id"], buddy["player_id"])
        st = c.get(path, headers=h).json()
        self.assertEqual(st["players"][0]["name"], "Shameem")
        self.assertTrue(st["players"][1]["name"].startswith("Shameem · "))
        self.assertIn(friend["id"][:6].upper(), st["players"][1]["name"])
        self.assertEqual(c.post(path+"/items", headers=h, json={"name":"Prize","min_bid":100}).status_code,200)
        for hd in (h,j):
            self.assertEqual(c.post(path+"/ready?value=true",headers=hd).status_code,200)
        started=c.post(path+"/start", headers=h).json()["state"]
        item=started["items"][0]["id"]
        self.assertEqual(c.post(path+"/bid", headers=j, params={"item_id":item,"round_no":1,"amount":100}).status_code,200)
        before=c.get(path,headers=h).json()
        moved=c.post("/api/session/claim?takeover=true",headers=headers(friend["token"],B)).json()
        self.assertEqual(moved["room_session"]["playerId"], buddy["player_id"])
        new=headers(buddy["token"],B)
        self.assertEqual(c.post(path+"/presence",headers=j).status_code,409)
        self.assertEqual(c.post(path+"/bid",headers=j,params={"item_id":item,"round_no":1,"amount":150}).status_code,409)
        after=c.get(path,headers=new).json()
        self.assertEqual(before["room"]["revision"],after["room"]["revision"])
        self.assertEqual(before["room"]["auction_ends_at"],after["room"]["auction_ends_at"])
        self.assertEqual(before["items"][0]["current_bid"],after["items"][0]["current_bid"])
        self.assertEqual([(p["id"],p["balance"]) for p in before["players"]],[(p["id"],p["balance"]) for p in after["players"]])
        self.assertEqual(c.post(path+"/control/end?generation=1",headers=h).status_code,200)
        self.assertEqual(c.get(path,headers=new).json()["purchases"][0]["winner_id"],buddy["player_id"])

    def test_registered_login_and_google_takeover(self):
        c=self.client
        account=self.account("Registered",mode="signup",email="reg@example.test",password="longpassword")
        room,path,h=self.create(account)
        credentials={"email":"reg@example.test","password":"longpassword"}
        self.assertEqual(c.post("/api/profile/login",headers=headers(screen=B),json=credentials).status_code,409)
        self.assertEqual(c.get(path,headers=h).status_code,200)
        moved=c.post("/api/profile/login?takeover=true",headers=headers(screen=B),json=credentials)
        self.assertEqual(moved.status_code,200,moved.text)
        self.assertEqual(moved.json()["room_session"]["playerId"],room["player_id"])
        self.assertEqual(c.get(path,headers=h).status_code,409)
        self.assertEqual(c.get(path,headers=headers(room["token"],B)).status_code,200)
        self.assertEqual(c.get("/api/profile",headers=headers(account["token"])).status_code,401)
        claims={"sub":"google-test","email":"google@example.test","email_verified":True,"name":"Google player"}
        with patch.dict(os.environ,{"GOOGLE_CLIENT_ID":"mock"}),patch.object(main,"verify_google",lambda *a: claims):
            claims["nonce"]=c.get("/api/auth/google/config").json()["nonce"]
            first=c.post("/api/auth/google",headers=headers(screen=A),json={"credential":"mock"})
            self.assertEqual(first.status_code,200,first.text)
            claims["nonce"]=c.get("/api/auth/google/config").json()["nonce"]
            self.assertEqual(c.post("/api/auth/google",headers=headers(screen=B),json={"credential":"mock"}).status_code,409)
            self.assertEqual(c.post("/api/auth/google?takeover=true",headers=headers(screen=B),json={"credential":"mock"}).status_code,200)

    def test_availability_settings_and_finished_departure(self):
        c=self.client
        host=self.account("Host")
        friend=self.account("Friend",C)
        room,path,h=self.create(host,password="room-password")
        fh=headers(friend["token"],C)
        self.assertEqual(c.get("/api/rooms/ZZZZZZ/availability",headers=fh).json()["available"],False)
        self.assertEqual(c.get(path+"/availability",headers=fh).json(),{"available":True,"password_required":True})
        self.assertEqual(c.post(path+"/join",headers=fh,json={"name":"Friend","password":"wrong"}).status_code,403)
        buddy,j=self.join(path,friend,password="room-password")
        self.assertEqual(c.post(path+"/items",headers=h,json={"name":"Prize","min_bid":300}).status_code,200)
        for hd in (h,j):
            self.assertEqual(c.post(path+"/ready?value=true",headers=hd).status_code,200)
        settings={"starting_coins":2000,"duration":30,"generation":1}
        self.assertEqual(c.patch(path+"/settings",headers=j,json=settings).status_code,403)
        self.assertEqual(c.patch(path+"/settings",headers=h,json={**settings,"starting_coins":200}).status_code,400)
        self.assertEqual(c.patch(path+"/settings",headers=h,json={**settings,"duration":61}).status_code,422)
        updated=c.patch(path+"/settings",headers=h,json=settings)
        self.assertEqual(updated.status_code,200,updated.text)
        state=updated.json()["state"]
        self.assertEqual(state["room"]["duration"],30)
        self.assertTrue(all(p["balance"]==2000 and not p["ready"] for p in state["players"]))
        self.assertEqual(c.get(path,headers=j).json()["room"]["starting_coins"],2000)
        for hd in (h,j): c.post(path+"/ready?value=true",headers=hd)
        self.assertEqual(c.post(path+"/start",headers=h).status_code,200)
        self.assertEqual(c.get(path+"/availability",headers=fh).json()["available"],False)
        self.assertEqual(c.patch(path+"/settings",headers=h,json=settings).status_code,409)
        self.assertEqual(c.post(path+"/control/end?generation=1",headers=h).status_code,200)
        self.assertEqual(c.post(path+"/rematch/request?generation=1",headers=h).status_code,200)
        self.assertEqual(c.post(path+"/leave",headers=j).status_code,200)
        state=c.get(path,headers=h).json()
        self.assertEqual(state["room"]["status"],"finished")
        self.assertEqual(state["room"]["rematch_open"],0)
        self.assertEqual(state["players"][1]["presence"],"left")
        self.assertEqual(c.post(path+"/rematch/request?generation=1",headers=h).status_code,409)
        self.assertEqual(c.post(path+"/rematch/respond?generation=1&accept=true",headers=j).status_code,401)
        self.assertEqual(c.post(path+"/rematch?generation=1",headers=h).status_code,409)

if __name__ == "__main__":
    unittest.main(verbosity=2)
