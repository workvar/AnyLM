## Check your packages

Open **Packages** under Dev tools and press **Scan**. It lists installed npm and Python packages that are out of date or have a known vulnerability, with the version that fixes it. Pressing Scan sends package names and versions to npm and PyPI.

**Ask AI to update them** starts a chat with that list. Large jumps can break code, so you may prefer to ask for one at a time:

```prompt
Update express to the latest version. Read its stored docs for breaking changes, fix our code, and run npm test.
```

## Write commits that become release notes

The release page groups commits by the word they start with:

| Commit message | Where it goes |
| --- | --- |
| `feat: add refunds` | Added |
| `fix: round totals to cents` | Fixed |
| `refactor: split the order service` | Changed |
| `docs: explain webhooks` | Documentation |
| `feat!: remove the v1 routes` | Breaking changes |

Commits that start with `chore`, `ci`, `build` or `test` are left out. Other messages go under Changed.

## Make a release

1. Open **Release** under Dev tools. It reads the version from `package.json`, `pyproject.toml` or `Cargo.toml`.
2. Pick patch, minor or major, or type a version.
3. Edit the notes, then press **Write version and changelog**. This updates the version and `CHANGELOG.md`.
4. Press **Commit and tag** to commit those files and tag the commit, for example as `v1.2.0`.
5. If `package.json` has a build script, choose it and press **Run build**.

AnyLM never pushes or publishes. When you are ready:

```bash
git push --follow-tags
```
