export interface DocPage {
  slug: string;
  title: string;
  /** One line, shown on the docs home page and in search results. */
  description: string;
}

export interface DocSection {
  title: string;
  pages: DocPage[];
}

/** Every page, in reading order. Each slug has a file in content/docs. */
export const DOC_SECTIONS: DocSection[] = [
  {
    title: "Start here",
    pages: [
      {
        slug: "getting-started",
        title: "Install and set up",
        description: "Install AnyLM and Ollama, pull two models and open your code.",
      },
      {
        slug: "first-project",
        title: "Build your first API",
        description: "One worked example from an empty folder to a tested, tagged release.",
      },
    ],
  },
  {
    title: "Work with the AI",
    pages: [
      {
        slug: "chat",
        title: "Chat and approvals",
        description: "Ask questions, let the AI change files, and decide what it may run.",
      },
      {
        slug: "context",
        title: "Give it context",
        description: "Instructions, PDFs, spreadsheets, images and folders the AI can search.",
      },
      {
        slug: "ai-edits",
        title: "Review AI edits",
        description: "See which lines an AI wrote, undo them, and turn a correction into a rule.",
      },
      {
        slug: "tasks",
        title: "Tasks and model tests",
        description: "Hand work to a model with a role, and find out which model does it best.",
      },
    ],
  },
  {
    title: "Write and debug",
    pages: [
      {
        slug: "editor",
        title: "Editor and search",
        description: "Go to a file or line, find and replace, and run any command by name.",
      },
      {
        slug: "debugging",
        title: "Find and fix problems",
        description: "Stack traces, test coverage, architecture, setup checks and library docs.",
      },
      {
        slug: "run-and-test",
        title: "Browser, API and database",
        description: "Test a running app, send requests and query SQLite or PostgreSQL.",
      },
      {
        slug: "release",
        title: "Packages and releases",
        description: "Find vulnerable packages, write a changelog, tag and build.",
      },
    ],
  },
  {
    title: "Extend and look up",
    pages: [
      {
        slug: "tools-and-skills",
        title: "Your own tools and skills",
        description: "Give models a command, a local service or a set of instructions.",
      },
      {
        slug: "local-api",
        title: "Local API",
        description: "Call your models from curl, Python or JavaScript.",
      },
      {
        slug: "shortcuts",
        title: "Keyboard shortcuts",
        description: "Every shortcut for macOS, Windows and Linux.",
      },
      {
        slug: "privacy-and-accounts",
        title: "Privacy and accounts",
        description: "What stays on your computer and what an account adds.",
      },
      {
        slug: "troubleshooting",
        title: "Troubleshooting",
        description: "Fixes for the usual problems, and what AnyLM does not do yet.",
      },
    ],
  },
];

export const DOC_PAGES: DocPage[] = DOC_SECTIONS.flatMap((section) => section.pages);

export function findDoc(slug: string): DocPage | undefined {
  return DOC_PAGES.find((page) => page.slug === slug);
}

export function neighbours(slug: string): { previous?: DocPage; next?: DocPage } {
  const at = DOC_PAGES.findIndex((page) => page.slug === slug);
  return { previous: DOC_PAGES[at - 1], next: DOC_PAGES[at + 1] };
}
