export interface Feature {
  glyph: string;
  title: string;
  body: string;
  upcoming?: boolean;
}

/** What sits under the editor: models, context, storage and teams. */
export const FEATURES: Feature[] = [
  {
    glyph: "◍",
    title: "Runs on Ollama",
    body: "Uses the models you already pulled. Browse, download and remove models in the app, with a note on which ones fit your memory.",
  },
  {
    glyph: "▤",
    title: "Context from your files",
    body: "Add code, PDF, Word, Excel, CSV, PowerPoint, images and folders to a project. They are indexed in a local Chroma database and the right parts go into each reply.",
  },
  {
    glyph: "◈",
    title: "Several agents on hard requests",
    body: "Simple questions stay fast. Complex ones are planned, split between agents that work side by side, and merged into one answer you can trace.",
  },
  {
    glyph: "⇄",
    title: "One endpoint for other apps",
    body: "An OpenAI-compatible server on a fixed local port, so editors and scripts share one loaded model instead of each loading their own.",
  },
  {
    glyph: "⛨",
    title: "No account needed",
    body: "Skip sign-in and use the whole editor. An account adds organizations, API keys and the Google and Outlook connectors.",
  },
  {
    glyph: "≋",
    title: "Stored on your disk",
    body: "Projects, chats and history live in a local SQLite database. Your code stays in your own folders, in plain files.",
  },
  {
    glyph: "⌘",
    title: "Policies for teams",
    body: "Organizations can choose which models members use, set usage limits and issue API keys.",
  },
  {
    glyph: "↻",
    title: "Updates itself",
    body: "Installers for macOS, Windows and Linux are built in public on GitHub, and the app updates from there.",
  },
  {
    glyph: "☁",
    title: "Cloud API backends",
    body: "Your own Claude or OpenAI key as an option beside local models, for when you choose it.",
    upcoming: true,
  },
];
