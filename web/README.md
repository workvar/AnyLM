# web

Marketing and download site for the AnyLM desktop app. Next.js 15, App Router,
Tailwind v4, framer-motion.

## Run it

```
cd web
npm install
cp .env.example .env.local   # optional, defaults point at workvar/AnyLM
npm run dev
```

## How downloads work

Nothing about the binaries is stored here. The site reads GitHub Releases at
request time:

- `lib/github.ts` calls the GitHub REST API and caches for 5 minutes.
- `lib/releases.ts` turns asset filenames into platform, arch and format.
- `lib/pickAsset.ts` chooses the single best asset for a visitor's OS.

So the flow is: push a tag → `.github/workflows/release.yml` builds mac, Windows
and Linux → installers are attached to a GitHub Release → this site picks them
up on the next revalidate.

Set `GITHUB_TOKEN` in `.env.local` only if you hit the 60 requests/hour
unauthenticated rate limit while developing.

## Pages

| Route       | What it does                                                       |
| ----------- | ------------------------------------------------------------------ |
| `/`         | Screenshot tour, full feature list, setup, shortcuts, tool catalog, API, comparison |
| `/docs`, `/docs/[slug]` | How to use the app, with worked examples                        |
| `/download` | Every asset in the latest release, grouped by platform and arch      |
| `/releases` | Full version history, so older builds stay reachable                 |
| `/privacy`  | Local-first privacy summary (accounts vs on-device data)             |
| `/api/releases`, `/api/releases/latest` | JSON, same data, for anything else that needs it |

Icons live in `public/`. Regenerate them from the repo root with `node scripts/generate-press-kit.js` (requires `@resvg/resvg-js`).

## Content

Each list on the home page has its own data file in `components/home/*.data.ts`.
`feature-index.data.ts` is the full feature list; keep it in step with the root
`README.md`.

`public/screenshots/*.webp` and `public/og.png` are taken from the real desktop
app with a sample project. Retake them when the app's look changes.

## Docs pages

Each page is one Markdown file in `content/docs`, listed in `lib/docs/nav.ts`,
which also sets the order, the side menu and the sitemap. To add a page, add the
file and its entry. Code blocks marked `prompt` are requests to type in the
app's chat, and `Mod Shift P` in backticks is drawn as keys.

Update the matching page when a feature or a button's name changes in the app.

## Visual language

Dark, flat and dense, like the app: small corners, thin rules, mint accent, and
real screenshots instead of drawn mockups.
