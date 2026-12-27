import re
import subprocess
import sys
from pathlib import Path

TESTS = ["test_zones.py", "test_rules_v2.py", "test_idea.py", "test_skeleton.py", "test_places.py"]
FAILURE_LINE = re.compile(r"^\s*(?:->\s*)?FAIL\b", re.MULTILINE)


def main() -> int:
    here = Path(__file__).resolve().parent
    failed = []
    for name in TESTS:
        result = subprocess.run([sys.executable, str(here / name)], capture_output=True, text=True)
        output = result.stdout + result.stderr
        ok = result.returncode == 0 and not FAILURE_LINE.search(output)
        summary = next((line for line in reversed(output.splitlines()) if "passed" in line), "")
        print(f"{'ok  ' if ok else 'FAIL'} {name} {summary.strip()}")
        if not ok:
            failed.append(name)
            print(output)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
