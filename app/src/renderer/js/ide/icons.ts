// Icons of the IDE frame, drawn inline so they work offline.
// index.html marks places with data-icon; hydrateIcons fills them.
const SHAPES: Record<string, string> = {
  files: '<path d="M8 3h7l5 5v9H8z"/><path d="M15 3v5h5M8 7H4v14h11v-4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 6 6"/>',
  chats: '<path d="M4 5h16v11H10l-4 4v-4H4z"/>',
  tools: '<path d="m4 6 5 6-5 6M12 18h8"/>',
  projects: '<path d="M3 6h6l2 2h10v11H3z"/>',
  artifacts: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  "panel-left": '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M9 4v16"/>',
  "panel-right": '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M15 4v16"/>',
  branch:
    '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 7v10M18 10c0 4-12 2-12 7"/>',
  "new-file": '<path d="M13 3H5v18h14V9zM13 3v6h6M12 12v6M9 15h6"/>',
  "new-folder": '<path d="M3 6h6l2 2h10v11H3zM12 11v5M9.5 13.5h5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.5-5.8L20 8.5M20 4v4.5h-4.5"/>',
  collapse: '<rect x="8" y="4" width="12" height="12"/><path d="M4 8v12h12M11 10h6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.6v.4"/>',
  home: '<path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/>',
};

export function icon(name: string, size = 16): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [key, value] of Object.entries({
    viewBox: "0 0 24 24", width: String(size), height: String(size), fill: "none", stroke: "currentColor",
    "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true",
  })) {
    svg.setAttribute(key, value);
  }
  svg.innerHTML = SHAPES[name] || ""; // fixed text from this file only
  return svg;
}

export function hydrateIcons(): void {
  for (const place of document.querySelectorAll<HTMLElement>("[data-icon]")) {
    place.prepend(icon(place.dataset.icon!, Number(place.dataset.iconSize) || 16));
  }
}
