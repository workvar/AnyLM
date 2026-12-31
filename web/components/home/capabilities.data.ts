export type CapabilityTab = "tools" | "skills";

export interface CapabilityItem {
  name: string;
  description: string;
  group?: string;
  risky?: boolean;
  upcoming?: boolean;
}

export const CAPABILITY_TABS: { id: CapabilityTab; label: string }[] = [
  { id: "tools", label: "Tools" },
  { id: "skills", label: "Skills" },
];

export const SKILLS: CapabilityItem[] = [
  {
    name: "Web research",
    description: "Search the web and fetch page contents for live URLs or current facts.",
    group: "Built-in",
  },
  {
    name: "Google Calendar",
    description: "Read and create events on the user's primary Google Calendar.",
    group: "Connector",
  },
  {
    name: "Outlook",
    description: "Read calendar and mail, and send mail via Microsoft 365.",
    group: "Connector",
  },
  {
    name: "Custom skills",
    description: "Bundle your own instructions with any tool picks; enable per chat.",
    group: "User-defined",
  },
  {
    name: "Project-first coding",
    description:
      "On coding turns, scaffold and write files in a working folder, research docs when online, and reply with a short summary instead of a full source dump.",
    group: "Built-in",
  },
  {
    name: "Research specialist",
    description:
      "Research role that plans deeper web + doc passes on complex questions.",
    group: "Built-in",
  },
  {
    name: "Slack",
    description:
      "Read channels and post messages in workspaces the user connects (confirm on send).",
    group: "Connector",
    upcoming: true,
  },
  {
    name: "Shared team skills",
    description: "Publish a skill once and enable it across an organisation's members.",
    group: "User-defined",
    upcoming: true,
  },
  {
    name: "Skill marketplace",
    description: "Browse and install community skills without hand-writing instruction bundles.",
    group: "User-defined",
    upcoming: true,
  },
];

export const TOOLS: CapabilityItem[] = [
  { name: "read_file", description: "Read a text file from the working folder.", group: "Filesystem" },
  {
    name: "list_directory",
    description: "List files and folders with sizes and modified dates.",
    group: "Filesystem",
  },
  {
    name: "write_file",
    description: "Create or overwrite a text file inside the working folder.",
    group: "Filesystem",
    risky: true,
  },
  {
    name: "create_directory",
    description: "Create a folder and any missing parents.",
    group: "Filesystem",
    risky: true,
  },
  {
    name: "move_path",
    description: "Move or rename a file or folder in the working folder.",
    group: "Filesystem",
    risky: true,
  },
  {
    name: "copy_path",
    description: "Copy a file or folder inside the working folder.",
    group: "Filesystem",
    risky: true,
  },
  {
    name: "delete_path",
    description: "Move a path to the system trash (recoverable).",
    group: "Filesystem",
    risky: true,
  },
  {
    name: "find_files",
    description: "Search recursively by name substring or glob.",
    group: "Filesystem",
  },
  {
    name: "create_project",
    description: "Create an AnyLM project with its own folder.",
    group: "Filesystem",
    risky: true,
  },
  {
    name: "browser_open",
    description: "Open your running app from localhost in a test browser.",
    group: "Browser",
  },
  {
    name: "browser_click",
    description: "Click a button or link on the open page.",
    group: "Browser",
  },
  {
    name: "browser_type",
    description: "Type into a field on the open page.",
    group: "Browser",
  },
  {
    name: "browser_screenshot",
    description: "Take a screenshot of the open page.",
    group: "Browser",
  },
  {
    name: "search_library_docs",
    description: "Search stored docs for the exact package versions in the project.",
    group: "Docs",
  },
  {
    name: "web_search",
    description: "DuckDuckGo search with URLs and snippets.",
    group: "Web",
  },
  {
    name: "http_fetch",
    description: "Call an HTTP API and return the response body.",
    group: "Web",
  },
  {
    name: "get_time",
    description: "Current date and time on this computer.",
    group: "System",
  },
  {
    name: "open_app_or_url",
    description: "Open an application, file, or URL on this computer.",
    group: "System",
    risky: true,
  },
  {
    name: "run_shell",
    description: "Run a shell command and return its output.",
    group: "System",
    risky: true,
  },
  {
    name: "ask_user",
    description: "Ask one clarifying question and wait for an answer.",
    group: "UX",
  },
  {
    name: "generate_document",
    description: "Write pdf, docx, pptx, xlsx or md files.",
    group: "Docs",
    risky: true,
  },
  {
    name: "gcal_list_events",
    description: "List primary Google Calendar events in a time window.",
    group: "Connectors",
  },
  {
    name: "gcal_create_event",
    description: "Create a Google Calendar event (confirm first).",
    group: "Connectors",
    risky: true,
  },
  {
    name: "outlook_list_events",
    description: "List Outlook calendar events.",
    group: "Connectors",
  },
  {
    name: "outlook_create_event",
    description: "Create an Outlook calendar event (confirm first).",
    group: "Connectors",
    risky: true,
  },
  {
    name: "outlook_list_mail",
    description: "List recent Outlook inbox messages.",
    group: "Connectors",
  },
  {
    name: "outlook_send_mail",
    description: "Send mail from Outlook (confirm first).",
    group: "Connectors",
    risky: true,
  },
];
