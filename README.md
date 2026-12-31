# AnyLM

**The AI code editor that runs on your machine.** A free, open source development IDE built on [Ollama](https://ollama.com). Local models read your project, write code, run it and test it in a browser. No account, and no code sent to a cloud model.

[Download](https://anylm.workvar.com/download) · [Docs](https://anylm.workvar.com/docs) · [Website](https://anylm.workvar.com) · [Releases](https://github.com/workvar/AnyLM/releases) · [Contributing](CONTRIBUTING.md)

![AnyLM with a project open: explorer, code editor and AI chat](web/public/screenshots/editor.webp)

## Quick start

1. Install [Ollama](https://ollama.com) and [AnyLM](https://anylm.workvar.com/download) (macOS, Windows or Linux).
2. Pull a coding model and an embedding model:

   ```bash
   ollama pull qwen2.5-coder:7b
   ollama pull nomic-embed-text
   ```

3. Open AnyLM, choose **Continue without signing in**, and create a project in the folder with your code.

The [docs](https://anylm.workvar.com/docs) continue from here, with worked examples. Models need tool calling to edit files. The Models page in Settings shows which ones fit your computer's memory.

## Features

### Editor

- **Code editor** (CodeMirror 6): highlighting for over 30 file types, folding, multiple cursors, bracket matching, find and replace, minimap and breadcrumbs.
- **Tabs** for files and tools, with unsaved changes marked.
- **Explorer**: create, rename, move and trash files, with git marks for new and changed files.
- **Go to file** and a **command palette** in one box.
- **Find in files**, as text or a regular expression.
- **Safe saving**: asks first when a file changed on disk since you opened it.
- **Status bar** with branch, cursor position, language, and whether Ollama and Chroma are running.
- Light and dark themes.

### AI in your code

- **Docked chat** that reads, writes and moves files in the project and runs shell commands.
- **Approval** for risky actions: allow once, for this session, or for the project.
- **Line authorship**: a mark beside each line an AI wrote, with the model, the time and your request.
- **AI edits**: a diff for every file an AI wrote, with Keep and Undo.
- **Rules**: AnyLM can suggest a rule from an edit you rejected. It is used only once you approve it.
- **Tasks**: a board where each task goes to a model with a role, runs in its own chat, then waits for review.
- **Several agents** for complex requests, planned, run side by side and merged, with a visible trail.
- **Model tests**: score models and instructions on questions about your own code.

### Understand and debug

- **Architecture** diagram from the imports in JavaScript, TypeScript and Python, copied as Mermaid.
- **Test coverage** from lcov, Istanbul and Cobertura reports, shown beside each line.
- **Stack traces** from JavaScript, Python, Java, C#, Go, Rust and Ruby that open the failing line.
- **Library docs** for the exact package versions you installed, searchable by you and the AI, offline.
- **Setup check** for missing tools, wrong versions, missing packages and missing `.env` keys.

### Run and ship

- **Test browser**: AIs open your app on localhost, click, type, read its errors and take screenshots.
- **API requests**: send and save them, with `{{NAME}}` filled in from `.env`.
- **Database**: tables and queries for SQLite and PostgreSQL. Read-only until you allow changes.
- **Packages**: finds outdated and vulnerable npm and Python packages.
- **Templates**: website, React app, Node API or Python API.
- **Release helper**: version, changelog, commit, tag and build. It never pushes.

### Context and memory

- **Project context** shared by every chat: instructions, links and files.
- **File types**: code, PDF, Word, Excel, CSV, PowerPoint, images and whole folders.
- **Local search index** with Chroma, so only the relevant parts go to the model.
- **Context meter**, and compacting for long chats.
- **Artifacts**: generate and preview PDF, Word, Excel, PowerPoint and Markdown.
- **Skills**: web research, Google Calendar, Outlook, and your own.

### Models and platform

- Browse, download and remove **Ollama models** in the app.
- **OpenAI-compatible API** at `http://127.0.0.1:3227/v1` for other apps on your machine, with an `anylm_` key from your account.
- **Memory protection** that stops a run before the computer runs out of memory.
- **SQLite storage** on your disk.
- **Optional sign-in**, needed only for organizations, usage limits, API keys, and the Google and Outlook connectors.
- **Auto-update** from GitHub Releases.

### Not in the app yet

- A built-in terminal. AIs can run commands, but you use your own terminal.
- Autocomplete from a language server, and a step-by-step debugger.
- Cloud models. Everything runs through Ollama for now.

## Shortcuts

`Mod` is Command on macOS and Ctrl on Windows and Linux.

| Action | Keys | Action | Keys |
| --- | --- | --- | --- |
| Go to file | `Mod P` | Save | `Mod S` |
| Command palette | `Mod Shift P` | Close tab | `Mod W` |
| Find in files | `Mod Shift F` | Find in this file | `Mod F` |
| Explorer | `Mod Shift E` | Toggle side bar | `Mod B` |
| Dev tools | `Mod Shift D` | Toggle chat | `Mod L` |

## What leaves your computer

Chat, embeddings and indexing run locally. These things use the network:

- Models you download, through Ollama.
- Tools that need the web, such as web search, page fetches and connectors.
- **Packages**, which sends package names and versions to npm and PyPI when you press Scan.
- Update checks against GitHub.
- Sign-in and organization data, if you use an account.
- Usage analytics, until you decline them. The app asks, and Settings, Privacy lists what is sent. By default that includes chat and project titles and model names, but not messages, code or files.

## Use the local API

```python
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:3227/v1", api_key="anylm_your_key")
client.chat.completions.create(
    model="llama3.2",
    messages=[{"role": "user", "content": "ship it"}],
)
```

Create the key in Settings, under Organization.

## Repository layout

| Path | Role |
| --- | --- |
| [`app/`](app/) | Electron desktop app (TypeScript, Bun) |
| [`web/`](web/) | Marketing + download site (Next.js), reads GitHub Releases |
| [`firebase/`](firebase/) | Auth, Firestore rules, hosted sign-in page |
| [`docs/`](docs/) | Release notes, specs, [launch kit](docs/launch/README.md) |
| [`press-kit/`](press-kit/) | Logos and social images for Product Hunt / press |
| `auth-backend/` | Retired NestJS service (reference only, not shipped) |

There is no inference server of yours to operate. Governance logic runs inside the app against Firestore under the signed-in user’s token; `firebase/firestore.rules` is the authorization layer.

## Develop from source

Prerequisites: [Bun](https://bun.sh) 1.1+, Ollama as above.

```bash
./scripts/setup.sh
./scripts/dev.sh
```

Firebase emulators:

```bash
./scripts/dev.sh --emulator
```

Manual app setup is in [`app/README.md`](app/README.md); Firebase deploy notes in [`firebase/README.md`](firebase/README.md).

## Configuration and secrets

| File | Contents | Ships in the app? |
| --- | --- | --- |
| `app/.env` | Firebase project id, web API key, public OAuth client ids, local service hosts | **Yes**, so treat as public |
| `.env.example` (repo root) | Code-signing + GitHub release credentials | No, CI only |

Provider client secrets for Google/GitHub live in the Firebase project. Outlook uses a public client with PKCE. User tokens are stored via the OS keystore (`app/src/main/token-store.ts`).

`app/scripts/build-env.js` refuses to bake keys matching `SECRET` / `PASSWORD` / `PRIVATE` / `*_TOKEN` / `CSC_*` / `APPLE_*` into the bundle.

## What enforcement does and does not guarantee

Firestore rules stop a user raising their own token limit, editing org policy without the role for it, reading a colleague’s prompts, or rewriting usage history. They cannot compel a client to report usage, so limits are cooperative rather than adversarial-proof.

That trade is deliberate: anyone who can patch the app can also run Ollama directly. REST-shaped paths in `app/src/main/api/` keep a seam if a server must return later.

## Community

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Launch kit](docs/launch/README.md) · [Brand and press kit](docs/brand/README.md)

## License

[MIT](LICENSE) © 2026 Yash Aryan and contributors. Icons and fonts from other projects are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
