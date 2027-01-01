// Whether this window has a signed-in account. Signing in is optional, so
// account-only views ask here and offer a way in instead of failing.
import { el, node } from "./dom.js";

let user: AuthUser | null = null;
let openSignIn: () => void = () => {};

export function setUser(next: AuthUser | null) {
  user = next;
  paintUserRow();
}

export function isSignedIn(): boolean {
  return user !== null;
}

/** auth.ts supplies the sign-in screen; importing it here would be a cycle. */
export function onSignInRequested(open: () => void) {
  openSignIn = open;
}

export function requestSignIn() {
  openSignIn();
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

function paintUserRow() {
  const name = user ? user.name || user.email || "" : "Not signed in";
  el("user-name").textContent = name;
  el("user-name").title = user ? user.email : "Everything on this computer works without an account";
  el("user-avatar").textContent = (user && initialsOf(name)) || "?";
  const button = el("logout-btn");
  button.textContent = user ? "Sign out" : "Sign in";
  button.classList.toggle("danger", !!user);
}

/** Empty state for a view that needs an account. */
export function signInPrompt(title: string, detail: string) {
  const wrap = node("div", "org-empty");
  wrap.appendChild(node("h2", "org-empty-title", title));
  wrap.appendChild(node("p", "org-empty-sub", detail));
  const button = node("button", "primary", "Sign in");
  button.onclick = requestSignIn;
  wrap.appendChild(button);
  return wrap;
}
