import main
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
import pytest

def test_public_room(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DB', tmp_path/'public.db')
    main.init_db()
    monkeypatch.setenv('BIDMATE_PUBLIC','1')
    with TestClient(main.app, base_url='https://testserver') as c:
        assert c.get('/healthz').json()['version']=='1.2.0'
        assert c.get('/').headers['strict-transport-security']=='max-age=31536000'
        assert 'data-password="roomPassword"' in c.get('/').text
        room=c.post('/api/rooms',json={'name':'Host','password':'secret'}).json()
        url='/api/rooms/'+room['code']+'/join'
        assert c.post(url,json={'name':'Friend','password':'wrong'}).status_code==403
        assert c.post(url,json={'name':'Friend','password':'secret'}).status_code==200
        ws='/ws/'+room['code']+'?token='+room['token']
        with pytest.raises(WebSocketDisconnect):
            with c.websocket_connect(ws,headers={'origin':'https://other.example'}): pass
        with c.websocket_connect(ws,headers={'origin':'https://testserver'}) as conn:
            assert conn.receive_json()['type']=='state'
            with main.db() as db: db.execute("UPDATE players SET expires_at='2000-01-01' WHERE id=?",(room['player_id'],))
            conn.send_text('check')
            with pytest.raises(WebSocketDisconnect): conn.receive_json()

def test_navigation_markup_and_cache():
    from html.parser import HTMLParser

    class IDs(HTMLParser):
        def __init__(self):
            super().__init__()
            self.ids = []
        def handle_starttag(self, tag, attrs):
            self.ids.extend(v for k, v in attrs if k == "id")

    with TestClient(main.app) as client:
        response = client.get("/")
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-cache"
        assert "© 2027 Last Raise" in response.text
        parsed = IDs()
        parsed.feed(response.text)
        for key in ("sideMenu", "menuToggle", "menuClose", "arenaSettings", "brandHome",
                    "homeBtn", "soundBtn", "audioSettings", "teamStyleBtn", "dashboardBtn",
                    "editOrganization", "logoutBtn", "installBtn", "lightTheme", "darkTheme"):
            assert parsed.ids.count(key) == 1, key
        assert client.get("/static/navigation.js").status_code == 200
        assert client.get("/static/navigation.css").status_code == 200
