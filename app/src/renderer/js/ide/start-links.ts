// The quick actions at the top of the Projects page.
import { el } from "../dom.js";
import { createChat } from "../chats.js";
import { openSettingsHub } from "../settings-hub.js";
import { openPalette } from "./palette.js";

export function initStartLinks(): void {
  el("start-chat").onclick = () => void createChat();
  el("start-commands").onclick = () => openPalette(">");
  el("start-models").onclick = () => void openSettingsHub("models");
}
