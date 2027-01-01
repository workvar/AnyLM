// Registers every IPC handler. Each area has its own file in this folder.
import * as pendingConfirmStore from "../pending-confirms";
import { registerAnalyticsIpc } from "./analytics";
import { registerAuthIpc } from "./auth";
import { registerChatTurnIpc } from "./chat-turns";
import { registerChatsIpc } from "./chats";
import { registerConfirmsIpc } from "./confirms";
import { registerContextIpc } from "./context";
import { registerDevIpc } from "./dev";
import { registerFilesIpc } from "./files";
import { registerGovernanceIpc } from "./governance";
import { registerKnowledgeIpc } from "./knowledge";
import { registerModelsIpc } from "./models";
import { registerProjectsIpc } from "./projects";
import { registerSettingsIpc } from "./settings";
import { registerToolsIpc } from "./tools";
import { registerUpdatesIpc } from "./updates";

function registerIpc(): void {
  // Confirms still marked live belong to agent loops that died with the last
  // process; turn them into offers before any window can ask for them.
  pendingConfirmStore.reconcileOnStartup();

  registerSettingsIpc();
  registerAnalyticsIpc();
  registerKnowledgeIpc();
  registerUpdatesIpc();
  registerAuthIpc();
  registerGovernanceIpc();
  registerToolsIpc();
  registerConfirmsIpc();
  registerModelsIpc();
  registerProjectsIpc();
  registerFilesIpc();
  registerChatsIpc();
  registerContextIpc();
  registerChatTurnIpc();
  registerDevIpc();
}

export { registerIpc };
