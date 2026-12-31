// The path above the text: folders, then the file.
import { node } from "../dom.js";
import { fileIcon } from "./file-icons.js";
import { icon } from "./icons.js";

export function breadcrumbs(path: string, showInTree: (path: string) => void): UiElement {
  const bar = node("nav", "breadcrumbs");
  bar.setAttribute("aria-label", "File path");
  const parts = path.split("/");
  parts.forEach((name, i) => {
    const isFile = i === parts.length - 1;
    const step = node("button");
    step.type = "button";
    if (isFile) step.append(fileIcon(path));
    step.append(name);
    step.onclick = () => showInTree(parts.slice(0, i + 1).join("/"));
    if (i) bar.append(icon("chevron"));
    bar.append(step);
  });
  return bar;
}
