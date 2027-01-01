// Streaming chat turns, and the replies the user gives while one is running.
import { ipcMain } from "electron";
import { startChat, stopChat } from "../chat";
import { answerAsk, answerConfirm } from "../chat/pending";
import type { ChatRequest } from "../chat/types";
import { withUsage } from "../usage/scope";

function registerChatTurnIpc(): void {
  ipcMain.on("chat:start", (event, request: ChatRequest) => {
    const send = (channel: string, payload: unknown) => {
      if (!event.sender.isDestroyed()) event.sender.send(channel, payload);
    };
    void withUsage({ projectId: request.projectId || null, source: "Chat" }, () => startChat(send, request));
  });
  ipcMain.on("chat:cancel", (_e, { id }) => {
    if (id) stopChat(id);
  });
  ipcMain.on("chat:tool-confirm-reply", (_e, { token, approved, scope }) =>
    answerConfirm(token, !!approved, scope || "once")
  );
  ipcMain.on("chat:ask-reply", (_e, { token, answer }) => answerAsk(token, answer));
}

export { registerChatTurnIpc };
