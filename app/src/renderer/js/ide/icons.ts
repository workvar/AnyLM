// Icons of the IDE frame, from the Codicons font that VS Code uses.
// index.html marks places with data-icon; hydrateIcons fills them.
const NAMES: Record<string, string> = {
  chats: "comment-discussion",
  tools: "tools",
  projects: "folder",
  artifacts: "package",
  settings: "settings-gear",
  "panel-left": "layout-sidebar-left",
  "panel-right": "layout-sidebar-right",
  branch: "git-branch",
  collapse: "collapse-all",
  chevron: "chevron-right",
  plus: "add",
};

/** Takes a name from the table above, or any Codicons name. */
export function icon(name: string, size = 16): HTMLElement {
  const mark = document.createElement("span");
  mark.className = `codicon codicon-${NAMES[name] || name}`;
  if (size !== 16) mark.style.fontSize = `${size}px`;
  mark.setAttribute("aria-hidden", "true");
  return mark;
}

export function hydrateIcons(root: ParentNode = document): void {
  for (const place of root.querySelectorAll<HTMLElement>("[data-icon]")) {
    place.prepend(icon(place.dataset.icon!, Number(place.dataset.iconSize) || 16));
  }
}
