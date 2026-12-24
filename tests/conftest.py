"""Keep automated unit/regression tests isolated from cloud credentials."""
import os
os.environ["BIDMATE_TESTING"] = "1"

import pytest

@pytest.fixture(autouse=True)
def instant_start_for_legacy_tests(monkeypatch):
    import main
    monkeypatch.setattr(main, "START_DELAY_SECONDS", 0)
