# GitHub publication

The project repository is [zoneidea/aotsmartlease](https://github.com/zoneidea/aotsmartlease), branch `main`. The local workspace was missing Git metadata; reconnect it to the existing remote history rather than publishing an unrelated initial commit or replacing history.

The publish snapshot includes application source, mock APIs/fixtures, reference assets, tests, package lock and current documentation. It excludes `node_modules`, `.next`, isolated `.next-*` output, root `.next*.zip` archives, recovery artifacts, test output and local `.env` values. `.env.example` remains tracked. Do not put credentials in remote URLs, commits or logs.

Before a subsequent publish:

```powershell
git status --short --branch
git fetch origin main
git diff --check
git diff --stat
```

Review and commit the intended files, then push with `git push origin main`. If the remote has advanced, reconcile its changes first. Never force-push the shared branch to resolve a normal divergence. Verify that local HEAD matches `git ls-remote origin refs/heads/main` after a successful push.

Windows may report dubious ownership when the workspace belongs to Administrators. Trust only this explicitly selected workspace when needed, using `git -c safe.directory=D:/Projects/DMK-SmartSpace ...` for the operation; do not use a wildcard trust exception. This does not change the user's global Git identity or credentials.

Runtime behavior, API payloads and database schemas do not change for publication. See the [change log](CHANGELOG.md) for feature verification. The latest build is an optimized Next.js production build in `.next-editor-verify`; generated build output is not part of the source commit.
