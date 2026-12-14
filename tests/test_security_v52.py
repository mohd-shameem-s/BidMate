import main
from security import RateLimiter
from fastapi.testclient import TestClient

def test_rate_limit():
    limiter=RateLimiter()
    assert limiter.allow('a',2)
    assert limiter.allow('a',2)
    assert not limiter.allow('a',2)
    assert limiter.allow('b',2)

def test_expiry_headers(tmp_path,monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'test.db');main.init_db()
    with TestClient(main.app) as c:
        p=c.post('/api/profile/guest',json={'name':'Player'}).json()
        h={'Authorization':'Bearer '+p['token']}
        r=c.get('/api/profile',headers=h)
        assert r.status_code==200 and r.headers['cache-control']=='no-store'
        assert r.headers['x-frame-options']=='DENY'
        with main.db() as db: db.execute("UPDATE accounts SET expires_at='2000-01-01' WHERE id=?",(p['id'],))
        assert c.get('/api/profile',headers=h).status_code==401
        a=c.post('/api/rooms',json={'name':'Host'}).json()
        with main.db() as db: db.execute("UPDATE players SET expires_at='2000-01-01' WHERE id=?",(a['player_id'],))
        assert c.get('/api/rooms/'+a['code'],headers={'Authorization':'Bearer '+a['token']}).status_code==401
