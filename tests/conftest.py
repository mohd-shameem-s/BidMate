"""Keep automated unit/regression tests isolated from cloud credentials."""
import os
os.environ["BIDMATE_TESTING"] = "1"
