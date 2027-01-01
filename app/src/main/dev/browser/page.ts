// Scripts run inside the tested page. They live in an isolated world: they
// see the page's elements but share no variables with its own code.
const WORLD = 1099;

/** Number the visible controls and return them with the page's text. */
const READ = `(() => {
  const visible = (e) => {
    const box = e.getBoundingClientRect();
    const style = getComputedStyle(e);
    return box.width > 0 && box.height > 0 && style.visibility !== "hidden";
  };
  const name = (e) =>
    (e.getAttribute("aria-label") || (e.labels && e.labels[0] && e.labels[0].innerText) ||
      e.innerText || e.placeholder || e.title || e.name || e.id || "").trim().replace(/\\s+/g, " ").slice(0, 80);
  const kind = (e) => {
    const tag = e.tagName.toLowerCase();
    return e.getAttribute("role") || (tag === "a" ? "link" : tag === "input" ? "input " + e.type : tag);
  };
  const value = (e) => {
    if (e.type === "password") return e.value ? " (filled in)" : "";
    if (e.type === "checkbox" || e.type === "radio") return e.checked ? " (on)" : " (off)";
    return "value" in e && e.value && e.tagName !== "BUTTON" ? " = " + JSON.stringify(e.value.slice(0, 80)) : "";
  };
  const query = "a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=menuitem],[contenteditable=true]";
  window.__controls = [...document.querySelectorAll(query)].filter(visible).slice(0, 150);
  const controls = window.__controls.map(
    (e, i) => "[" + (i + 1) + "] " + kind(e) + ' "' + name(e) + '"' + value(e) + (e.disabled ? " (disabled)" : "")
  );
  return { text: (document.body ? document.body.innerText : "").slice(0, 6000), controls };
})()`;

const FIND = `const e = (window.__controls || [])[NUMBER - 1];
  if (!e || !e.isConnected) return "gone";
  if (e.disabled) return "disabled";
  e.scrollIntoView({ block: "center" });`;

function clickScript(number: number): string {
  return `(() => { ${FIND.replace("NUMBER", String(number))} e.focus(); e.click(); return "ok"; })()`;
}

/** Sets the value the way typing does, so frameworks notice the change. */
function typeScript(number: number, text: string, submit: boolean): string {
  return `(() => { ${FIND.replace("NUMBER", String(number))}
    const text = ${JSON.stringify(text)};
    e.focus();
    if (e.tagName === "SELECT") {
      const option = [...e.options].find((o) => o.value === text || o.text.trim() === text);
      if (!option) return "no option";
      e.value = option.value;
    } else if (e.isContentEditable) {
      e.textContent = text;
    } else {
      const base = e.tagName === "TEXTAREA" ? HTMLTextAreaElement : e.tagName === "INPUT" ? HTMLInputElement : null;
      if (!base) return "not a field";
      Object.getOwnPropertyDescriptor(base.prototype, "value").set.call(e, text);
    }
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
    if (${submit}) {
      const keys = { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true };
      const go = e.dispatchEvent(new KeyboardEvent("keydown", keys));
      if (go && e.form) e.form.requestSubmit();
    }
    return "ok"; })()`;
}

export { WORLD, READ, clickScript, typeScript };
