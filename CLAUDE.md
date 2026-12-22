# PulsePitch — agent rules

## Pushing code

Every `git push` runs `.githooks/pre-push`, which blocks the push if it finds secret files (`.env`, keys, certs), secrets in content (gitleaks), or BLOCKING issues from an AI code review.

- Run `git push` with a Bash timeout of at least 600000 ms; the review can take several minutes.
- If the push is rejected, read the hook output, fix every BLOCKING item and every secret finding, commit the fix, and push again. Repeat until it passes.
- Never bypass the hook: no `--no-verify`, no editing or disabling `.githooks/`, no changing `core.hooksPath`.
- If a secret was committed, remove it from the commit history (not just the latest commit) and tell the user so they can rotate it.
- If the review is wrong about something, stop and ask the user instead of working around it.
