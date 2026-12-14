import main
from fastapi.testclient import TestClient

def test_google_identity(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DB', tmp_path/'google.db')
    main.init_db()
    monkeypatch.setenv('GOOGLE_CLIENT_ID','test-client')
    with TestClient(main.app) as c:
        nonce=c.get('/api/auth/google/config').json()['nonce']
        claims={'sub':'test-sub','email':'test@example.com','email_verified':False,'nonce':nonce,'name':'Test Player'}
        monkeypatch.setattr(main,'verify_google',lambda *args: claims)
        assert c.post('/api/auth/google',json={'credential':'mock'}).status_code==401
        claims['email_verified']=True
        assert c.post('/api/auth/google',json={'credential':'mock'}).status_code==200
        assert c.post('/api/auth/google',json={'credential':'mock'}).status_code==401
        nonce=c.get('/api/auth/google/config').json()['nonce']; claims['nonce']=nonce
        assert c.post('/api/auth/google',json={'credential':'mock'}).status_code==200
