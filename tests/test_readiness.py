import main
from fastapi.testclient import TestClient

def test_readiness(tmp_path,monkeypatch):
    monkeypatch.setattr(main,'DB',tmp_path/'test.db');main.init_db()
    with TestClient(main.app) as c:
        a=c.post('/api/rooms',json={'name':'Host'}).json();u='/api/rooms/'+a['code'];h={'Authorization':'Bearer '+a['token']}
        b=c.post(u+'/join',json={'name':'Friend'}).json();j={'Authorization':'Bearer '+b['token']}
        assert c.post(u+'/request-ready',headers=j).status_code==403
        assert c.post(u+'/request-ready',headers=h).status_code==200
        assert c.get(u,headers=j).json()['players'][1]['readiness_request']=='requested'
        assert c.post(u+'/readiness-response?done=false',headers=j).status_code==200
        assert c.get(u,headers=h).json()['players'][1]['readiness_request']=='waiting'
        assert c.post(u+'/request-ready',headers=h).status_code==200
        assert c.post(u+'/readiness-response?done=true',headers=j).status_code==200
        assert c.get(u,headers=h).json()['players'][1]['ready']==1
        assert c.post(u+'/readiness-response?done=true',headers=j).status_code==409
