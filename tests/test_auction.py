import main
from fastapi.testclient import TestClient

def test_rounds_and_security(tmp_path, monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'test.db'); main.init_db()
    with TestClient(main.app) as c:
        a=c.post('/api/rooms',json={'name':'Host'}).json(); u='/api/rooms/'+a['code']; h={'Authorization':'Bearer '+a['token']}
        b=c.post(u+'/join',json={'name':'Friend'}).json(); j={'Authorization':'Bearer '+b['token']}
        assert c.get(u).status_code==401
        assert c.post(u+'/items',headers=h,json={'name':'Movie','min_bid':100}).status_code==200
        assert c.post(u+'/items',headers=j,json={'name':' movie ','min_bid':100}).status_code==409
        assert c.post(u+'/start',headers=h).status_code==409
        c.post(u+'/ready?value=true',headers=j)
        assert c.post(u+'/start',headers=h).status_code==409
        assert c.post(u+'/ready?value=true',headers=h).status_code==200
        d=c.post(u+'/start',headers=h).json()['state']; iid=d['items'][0]['id']
        assert c.post(u+'/start',headers=h).status_code==409
        q=f'?item_id={iid}&round_no=1'
        c.post(u+'/pass'+q,headers=h); d=c.post(u+'/pass'+q,headers=j).json()['state']; assert d['room']['round']==2
        assert c.post(u+'/pass'+q,headers=h).status_code==409
        q=f'?item_id={iid}&round_no=2'
        assert c.post(u+'/bid'+q+'&amount=100',headers=h).status_code==200
        assert c.post(u+'/bid'+q+'&amount=150',headers=h).status_code==409
        d=c.post(u+'/pass'+q,headers=j).json()['state']; assert d['room']['status']=='finished'; assert d['items'][0]['final_price']==100

def test_capacity(tmp_path,monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'test.db'); main.init_db()
    with TestClient(main.app) as c:
        a=c.post('/api/rooms',json={'name':'Host'}).json(); u='/api/rooms/'+a['code']
        for i in range(7): assert c.post(u+'/join',json={'name':f'Friend {i}'}).status_code==200
        assert c.post(u+'/join',json={'name':'Extra'}).status_code==400

def test_profiles_controls(tmp_path,monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'test.db'); main.init_db()
    with TestClient(main.app) as c:
        assert c.post('/api/profile/guest',json={'name':' '}).status_code==400
        assert c.post('/api/profile/guest',json={'name':'Shameem'}).json()['guest']==1
        p={'name':'Shameem','email':'s@example.test','password':'testpass123'}
        assert c.post('/api/profile/signup',json=p).status_code==200
        assert c.post('/api/profile/login',json=p).status_code==200
        a=c.post('/api/rooms',json={'name':'Host'}).json(); u='/api/rooms/'+a['code']; h={'Authorization':'Bearer '+a['token']}
        b=c.post(u+'/join',json={'name':'Friend'}).json(); j={'Authorization':'Bearer '+b['token']}
        d=c.post(u+'/join',json={'name':'Extra'}).json()
        assert c.post(u+'/control/remove?target='+d['player_id'],headers=j).status_code==403
        assert c.post(u+'/control/remove?target='+d['player_id'],headers=h).status_code==200
        assert c.post(u+'/chat',headers=j,json={'message':'Hello'}).status_code==200
        assert c.get(u,headers=h).json()['chat'][0]['message']=='Hello'
        assert c.post(u+'/control/transfer?target='+b['player_id'],headers=h).status_code==200
        c.post(u+'/items',headers=h,json={'name':'Movie','min_bid':100}); c.post(u+'/ready?value=true',headers=h)
        assert c.post(u+'/start',headers=j).status_code==409
        assert c.post(u+'/ready?value=true',headers=j).status_code==200
        item=c.post(u+'/start',headers=j).json()['state']['items'][0]['id']
        assert c.post(u+'/control/pause',headers=j).status_code==200
        assert c.post(u+f'/bid?item_id={item}&round_no=1&amount=100',headers=h).status_code==400
        assert c.post(u+'/control/resume',headers=j).status_code==200
        assert c.post(u+f'/bid?item_id={item}&round_no=1&amount=100',headers=h).status_code==200

def test_leader_cannot_pass_but_outbid_player_can(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DB', tmp_path/'test.db'); main.init_db()
    with TestClient(main.app) as c:
        a=c.post('/api/rooms',json={'name':'Host'}).json(); u='/api/rooms/'+a['code']; h={'Authorization':'Bearer '+a['token']}
        b=c.post(u+'/join',json={'name':'Friend'}).json(); j={'Authorization':'Bearer '+b['token']}
        c.post(u+'/items',headers=h,json={'name':'Movie','min_bid':100})
        c.post(u+'/ready?value=true',headers=j)
        assert c.post(u+'/start',headers=h).status_code==409
        assert c.post(u+'/ready?value=true',headers=h).status_code==200
        d=c.post(u+'/start',headers=h).json()['state']; q=f"?item_id={d['items'][0]['id']}&round_no=1"
        assert c.post(u+'/bid'+q+'&amount=100',headers=h).status_code==200
        assert c.post(u+'/pass'+q,headers=h).status_code==409
        d=c.get(u,headers=h).json(); assert d['items'][0]['current_bidder_id']==a['player_id']; assert not d['items'][0]['passes']
        amount=100+d['room']['bid_increment']
        assert c.post(u+'/bid'+q+f'&amount={amount}',headers=j).status_code==200
        assert c.post(u+'/pass'+q,headers=j).status_code==409
        d=c.post(u+'/pass'+q,headers=h).json()['state']; assert d['room']['status']=='finished'; assert d['items'][0]['final_price']==amount


def test_host_readiness_required_and_reset(tmp_path, monkeypatch):
    monkeypatch.setattr(main, 'DB', tmp_path/'ready.db'); main.init_db()
    with TestClient(main.app) as c:
        a=c.post('/api/rooms',json={'name':'Host'}).json(); u='/api/rooms/'+a['code']; h={'Authorization':'Bearer '+a['token']}
        b=c.post(u+'/join',json={'name':'Friend'}).json(); j={'Authorization':'Bearer '+b['token']}
        assert c.post(u+'/ready?value=true',headers=h).status_code==200
        assert c.post(u+'/ready?value=true',headers=j).status_code==200
        assert c.post(u+'/items',headers=h,json={'name':'New item','min_bid':100}).status_code==200
        players=c.get(u,headers=h).json()['players']
        assert sum(bool(p['ready']) for p in players)==1
        assert c.post(u+'/start',headers=h).status_code==409
        assert c.post(u+'/start',headers=j).status_code==403
        assert c.post(u+'/ready?value=true',headers=h).status_code==200
        assert c.post(u+'/start',headers=h).status_code==200
