// Browser tools as the model sees them. Kept apart from the code that runs
// them, so listing tools does not load a browser.
const TOOL_DEFS = [
  {
    id: "browser_open",
    name: "browser_open",
    builtin: true,
    risky: true,
    projectOnly: true,
    description:
      "Open a page of the app you are building in a hidden test browser, and return its text, numbered " +
      "controls and errors. Only addresses on this computer, such as http://localhost:3000. Start the " +
      "app first with run_shell, in the background: npm run dev > /tmp/dev.log 2>&1 &",
    params: [{ name: "url", description: "Address on this computer", required: true }],
  },
  {
    id: "browser_click",
    name: "browser_click",
    builtin: true,
    risky: false,
    projectOnly: true,
    description: "Click a numbered control in the test browser, and return the page afterwards.",
    params: [{ name: "number", description: "Number of the control, from the last result", required: true }],
  },
  {
    id: "browser_type",
    name: "browser_type",
    builtin: true,
    risky: false,
    projectOnly: true,
    description: "Fill in a numbered field in the test browser, or choose an option in a list.",
    params: [
      { name: "number", description: "Number of the field, from the last result", required: true },
      { name: "text", description: "Text to enter", required: true },
      { name: "submit", description: "yes to press Enter afterwards", required: false },
    ],
  },
  {
    id: "browser_screenshot",
    name: "browser_screenshot",
    builtin: true,
    risky: false,
    projectOnly: true,
    description: "Take a screenshot in the test browser, to check how the page looks.",
    params: [],
  },
];

const NAMES = new Set(TOOL_DEFS.map((t) => t.name));

export { TOOL_DEFS, NAMES };
