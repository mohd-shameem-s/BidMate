import main
from fastapi.testclient import TestClient

def test_rematch_history_password_style(tmp_path,monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'test.db');main.init_db()
    with TestClient(main.app) as c:
        p=c.post('/api/profile/guest',json={'name':'Host'}).json(); ph={'Authorization':'Bearer '+p['token']}
        assert c.patch('/api/team-style',headers=ph,json={'color':'#123456'}).status_code==200
        a=c.post('/api/rooms',headers=ph,json={'name':'Host','mode':'rapid','duration':8,'bid_increment':25,'password':'secret'}).json();u='/api/rooms/'+a['code'];h={'Authorization':'Bearer '+a['token']}
        assert a['state']['players'][0]['team_color']=='#123456';assert 'password_hash' not in a['state']['room']
        assert c.post(u+'/join',json={'name':'Friend'}).status_code==403
        b=c.post(u+'/join',json={'name':'Friend','password':'secret'}).json();j={'Authorization':'Bearer '+b['token']}
        c.post(u+'/items',headers=h,json={'name':'Movie','min_bid':100});c.post(u+'/ready?value=true',headers=j)
        assert c.post(u+'/ready?value=true',headers=h).status_code==200
        d=c.post(u+'/start',headers=h).json()['state']; iid=d['items'][0]['id'];q=f'?item_id={iid}&round_no=1'
        assert c.post(u+'/bid'+q+'&amount=100',headers=h).status_code==200
        assert c.post(u+'/pass'+q,headers=j).json()['state']['room']['status']=='finished'
        assert c.get('/api/dashboard',headers=ph).json()[0]['spent']==100
        assert c.post(u+'/rematch?generation=1',headers=j).status_code==403
        assert c.post(u+'/rematch/request?generation=1',headers=h).status_code==200
        assert c.post(u+'/rematch/respond?generation=1&accept=true',headers=j).status_code==200
        d=c.post(u+'/rematch?generation=1',headers=h).json()['state'];assert d['room']['status']=='lobby' and d['room']['generation']==2 and d['items'][0]['id']!=iid
        assert all(p['balance']==1000 for p in d['players']);assert len(c.get('/api/dashboard',headers=ph).json())==1
        assert c.get('/sw.js').status_code==200
