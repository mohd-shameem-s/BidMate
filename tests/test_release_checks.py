"""Regression checks for public-release input bounds and rate-limit headers."""

import main
import security
from fastapi.testclient import TestClient
from unittest.mock import patch


def test_release_input_bounds(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB", tmp_path / "release.db")
    main.init_db()

    with TestClient(main.app) as client:
        assert client.post("/api/rooms", json={
            "name": "Host", "avatar": "x" * 13
        }).status_code == 422

        room = client.post("/api/rooms", json={
            "name": "Host", "avatar": "avatar-1"
        }).json()
        path = "/api/rooms/" + room["code"]
        headers = {"Authorization": "Bearer " + room["token"]}

        assert client.post(path + "/join", json={
            "name": "Friend", "avatar": "x" * 13
        }).status_code == 422

        for invalid in [{"category": "x" * 41}, {"image_url": "x" * 2049}]:
            assert client.post(path + "/items", headers=headers, json={
                "name": "Headphones", "min_bid": 100, **invalid
            }).status_code == 422

        assert client.post(path + "/items", headers=headers, json={
            "name": "Headphones", "min_bid": 100, "category": "Other",
            "image_url": "https://example.com/item.png"
        }).status_code == 200


def test_rate_limit_retains_security_headers(monkeypatch):
    monkeypatch.setenv("BIDMATE_PUBLIC", "1")

    with patch.object(security.limiter, "allow", return_value=False):
        with TestClient(main.app) as client:
            response = client.get("/api/profile")
            assert response.status_code == 429
            assert response.headers["retry-after"] == "60"
            assert response.headers["cache-control"] == "no-store"
            assert response.headers["x-content-type-options"] == "nosniff"
            assert response.headers["x-frame-options"] == "DENY"
            assert response.headers["referrer-policy"] == "no-referrer"
            assert response.headers["strict-transport-security"] == "max-age=31536000"
