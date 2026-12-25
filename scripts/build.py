"""Validate the Python and vanilla JavaScript source without contacting Neon."""
from pathlib import Path
import py_compile
import subprocess

root = Path(__file__).resolve().parent.parent
for name in ("main.py", "security.py", "cloud_db.py"):
    py_compile.compile(str(root / name), doraise=True)
for file in sorted((root / "static").glob("*.js")):
    subprocess.run(["node", "--check", str(file)], check=True)
subprocess.run(["node", str(root / "tests/audio.test.cjs")], check=True, cwd=root)
subprocess.run(["node", str(root / "tests/audio_preview.test.cjs")], check=True, cwd=root)
subprocess.run(["node", str(root / "tests/navigation.test.cjs")], check=True, cwd=root)
subprocess.run(["node", str(root / "tests/layout_refinement.test.cjs")], check=True, cwd=root)
subprocess.run(["node", str(root / "tests/sync_recovery.test.cjs")], check=True, cwd=root)
subprocess.run(["node", str(root / "tests/session_lobby.test.cjs")], check=True, cwd=root)
print("Last Raise build checks passed.")
