import main
from fastapi.testclient import TestClient

def test_organization(tmp_path, monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'org.db'); main.init_db(); main.init_db()
    with TestClient(main.app) as c:
        p=c.post('/api/profile/signup',json={'name':'Shameem','email':'test@example.com','password':'password123','organization':' Team  A '}).json()
        assert p['organization']=='Team A'
        p=c.post('/api/profile/login',json={'email':'test@example.com','password':'password123'}).json()
        assert p['organization']=='Team A'
        h={'Authorization':'Bearer '+p['token']}
        assert c.patch('/api/profile/organization',headers=h,json={'organization':'Team B'}).json()['organization']=='Team B'
        assert c.patch('/api/profile/organization',json={'organization':'X'}).status_code==401
        assert c.post('/api/profile/guest',json={'name':'Guest','organization':'x'*51}).status_code==422
        a=c.post('/api/rooms',json={'name':'Host','organization':'Team B'}).json(); u='/api/rooms/'+a['code']; h={'Authorization':'Bearer '+a['token']}
        b=c.post(u+'/join',json={'name':'Friend','organization':'Team C'}).json(); j={'Authorization':'Bearer '+b['token']}
        assert b['state']['players'][1]['organization']=='Team C'
        c.post(u+'/chat',headers=j,json={'message':'Hello'})
        assert c.get(u,headers=h).json()['chat'][0]['organization']=='Team C'
        c.post(u+'/items',headers=h,json={'name':'Movie','min_bid':100}); c.post(u+'/ready?value=true',headers=j)
        assert c.post(u+'/ready?value=true',headers=h).status_code==200
        d=c.post(u+'/start',headers=h).json()['state']; iid=d['items'][0]['id']; q=f'?item_id={iid}&round_no=1'
        c.post(u+'/bid'+q+'&amount=100',headers=h)
        assert c.get(u,headers=h).json()['items'][0]['current_bidder_organization']=='Team B'
        d=c.post(u+'/pass'+q,headers=j).json()['state']; assert d['purchases'][0]['winner_organization']=='Team B'
