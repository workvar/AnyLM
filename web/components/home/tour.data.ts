export interface TourStop {
  id: string;
  title: string;
  body: string;
  points: string[];
  image: string;
  alt: string;
}

export const TOUR: TourStop[] = [
  {
    id: "edits",
    title: "Know which lines an AI wrote",
    body: "Every file an AI writes is recorded with the model, the time and what you asked for. A purple mark beside a line shows it came from a model. Click it to see why.",
    points: ["Diff for each edit", "Keep or undo one file at a time", "Turn a rejected edit into a project rule"],
    image: "/screenshots/edits.webp",
    alt: "The AI edits tab showing a diff of pricing.ts with Keep and Undo buttons",
  },
  {
    id: "palette",
    title: "Move around by keyboard",
    body: "Jump to any file by typing part of its name, or type > to run any command. Find in files takes plain text or a regular expression.",
    points: ["Go to file", "Command palette", "Find in files", "Find and replace in a file"],
    image: "/screenshots/palette.webp",
    alt: "The quick open box listing files that match the letters typed",
  },
  {
    id: "database",
    title: "Query your database in a tab",
    body: "SQLite files in the project show up by themselves. Add a PostgreSQL address for anything else. Queries only read until you allow changes.",
    points: ["SQLite and PostgreSQL", "Saved API requests with .env values", "Test browser the AI can drive"],
    image: "/screenshots/database.webp",
    alt: "The database tab with a SQL query over an orders table and its results",
  },
  {
    id: "architecture",
    title: "See how the code fits together",
    body: "A diagram drawn from the imports in your JavaScript, TypeScript and Python files. Copy it as Mermaid for your docs.",
    points: ["Architecture diagram", "Test coverage beside the code", "Stack traces that open the failing line"],
    image: "/screenshots/architecture.webp",
    alt: "An architecture diagram with folders as boxes and imports as arrows",
  },
  {
    id: "tasks",
    title: "Hand tasks to different models",
    body: "Put work on a board and give each task a model and a role. It runs in its own chat, then waits for your review.",
    points: ["Coder, reviewer and other roles", "Model tests on your own code", "Rules every AI in the project follows"],
    image: "/screenshots/tasks.webp",
    alt: "The task board with tasks assigned to two local models",
  },
];
