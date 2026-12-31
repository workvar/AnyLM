// Building blocks shared by the Dev tools panels.
import { node } from "../dom.js";

/** Electron adds this in front of messages from the preload script. */
function messageOf(error: unknown): string {
  const text = String((error as Error)?.message || error).replace(/^Error: /, "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A line under a panel's controls that reports what happened. */
export interface Notice {
  root: UiElement;
  say(text: string): void;
  fail(error: unknown): void;
  clear(): void;
}

export function createNotice(): Notice {
  const root = node("p", "dev-notice");
  root.setAttribute("role", "status");
  const set = (text: string, failed: boolean) => {
    root.textContent = text;
    root.classList.toggle("failed", failed);
  };
  return {
    root,
    say: (text) => set(text, false),
    fail: (error) => set(messageOf(error), true),
    clear: () => set("", false),
  };
}

/** A button that is disabled while its action runs and reports its failure. */
export function button(
  label: string,
  notice: Notice | null,
  action: () => unknown,
  style = "ghost small"
): UiElement {
  const b = node("button", style, label);
  b.type = "button";
  b.onclick = async (event) => {
    event.stopPropagation();
    if (b.disabled) return;
    b.disabled = true;
    notice?.clear();
    try {
      await action();
    } catch (e) {
      if (notice) notice.fail(e);
      else console.error(e);
    } finally {
      b.disabled = false;
    }
  };
  return b;
}

export function row(...children: Array<UiElement | null>): UiElement {
  const r = node("div", "dev-row");
  r.append(...children.filter(Boolean));
  return r;
}

export function input(placeholder: string, value = "", label = placeholder): UiElement {
  const i = node("input", "auth-input");
  i.placeholder = placeholder;
  i.value = value;
  i.setAttribute("aria-label", label);
  return i;
}

export function textarea(placeholder: string, value = "", rows = 4, label = placeholder): UiElement {
  const t = node("textarea", "auth-input dev-textarea");
  t.placeholder = placeholder;
  t.value = value;
  t.rows = rows;
  t.setAttribute("aria-label", label);
  return t;
}

export function select(label: string, options: Array<[string, string]>, value = ""): UiElement {
  const s = node("select");
  s.setAttribute("aria-label", label);
  for (const [id, text] of options) {
    const option = node("option", "", text);
    option.value = id;
    s.appendChild(option);
  }
  s.value = value || options[0]?.[0] || "";
  return s;
}

/** A labelled control. */
export function field(label: string, control: UiElement): UiElement {
  const wrap = node("label", "dev-field");
  wrap.append(node("span", "", label), control);
  return wrap;
}

export function checkbox(label: string, checked = false): { root: UiElement; box: UiElement } {
  const root = node("label", "dev-check");
  const box = node("input");
  box.type = "checkbox";
  box.checked = checked;
  root.append(box, node("span", "", label));
  return { root, box };
}

export function empty(text: string): UiElement {
  return node("div", "grid-empty", text);
}

export function badge(text: string, tone: "ok" | "warn" | "fail" | "plain" = "plain"): UiElement {
  return node("span", `dev-badge ${tone}`, text);
}

export function table(headings: string[], rows: Array<Array<string | UiElement | null>>): UiElement {
  const t = node("table", "dev-table");
  const head = node("tr");
  for (const heading of headings) head.appendChild(node("th", "", heading));
  const thead = node("thead");
  thead.appendChild(head);
  const body = node("tbody");
  for (const cells of rows) {
    const tr = node("tr");
    for (const cell of cells) {
      const td = node("td", cell === null ? "dev-null" : "", typeof cell === "string" ? cell : null);
      if (cell === null) td.textContent = "NULL";
      else if (typeof cell !== "string") td.appendChild(cell);
      tr.appendChild(td);
    }
    body.appendChild(tr);
  }
  t.append(thead, body);
  const scroll = node("div", "dev-scroll");
  scroll.appendChild(t);
  return scroll;
}

/** Text that opens something when clicked. */
export function link(text: string, onClick: () => void): UiElement {
  const b = node("button", "dev-link", text);
  b.type = "button";
  b.onclick = onClick;
  return b;
}

/** Copies without the clipboard permission, which the app does not grant. */
export function copyText(text: string): void {
  const holder = node("textarea");
  holder.value = text;
  holder.style.position = "fixed";
  holder.style.opacity = "0";
  document.body.appendChild(holder);
  holder.select();
  document.execCommand("copy");
  holder.remove();
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}
