"""Regression checks for fast room snapshots and deterministic room locks."""
from contextlib import contextmanager
import sqlite3

from fastapi.testclient import TestClient
import main
from cloud_db import room_lock_key, LOCK_KEY


def test_room_locks_are_stable_and_separate():
    assert room_lock_key(None) == LOCK_KEY
    assert room_lock_key('ABC123') == room_lock_key('abc123')
    assert room_lock_key('ABC123') != room_lock_key('ABC124')


def test_snapshot_query_count_does_not_grow_with_wishlist(tmp_path, monkeypatch):
    path = tmp_path / 'perf.db'
    monkeypatch.setattr(main, 'DB', path)
    main.init_db()
    with TestClient(main.app) as client:
        host = client.post('/api/rooms', json={'name': 'Host'}).json()
        code = host['code']
    with main.db() as db:
        for i in range(20):
            db.execute('INSERT INTO items(id,room_code,owner_id,name,min_bid,position) VALUES(?,?,?,?,?,?)',
                       (str(i), code, host['player_id'], f'Item {i}', 100, i))
    queries = []
    original_db = main.db

    @contextmanager
    def traced_db(*args, **kwargs):
        with original_db(*args, **kwargs) as db:
            db.set_trace_callback(queries.append)
            yield db

    monkeypatch.setattr(main, 'db', traced_db)
    state = main.snapshot(code)
    assert len(state['items']) == 20
    assert sum(q.lstrip().upper().startswith('SELECT') for q in queries) == 7
