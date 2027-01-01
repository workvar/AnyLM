// One-time import of the JSON files AnyLM used before SQLite.
//
// The original files are copied to backups/ first and are never changed, so a
// failed import loses nothing and an older version of the app still opens.
import type { DatabaseSync } from "node:sqlite";
import * as fs from "fs";
import * as path from "path";
import { saveChat, saveProject, saveThread } from "./rows";

const PROJECTS_FILE = "llmeter-projects.json";
const CHATS_FILE = "llmeter-chats.json";

function backUp(dir: string, file: string): void {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backups = path.join(dir, "backups");
  fs.mkdirSync(backups, { recursive: true });
  fs.copyFileSync(path.join(dir, file), path.join(backups, `${stamp}-${file}`));
}

function importProjects(db: DatabaseSync, projects: Project[]): void {
  for (const project of projects) {
    if (!project?.id) continue;
    saveProject(db, project);
    for (const thread of project.threads || []) if (thread?.id) saveThread(db, project.id, thread);
  }
}

function importChats(db: DatabaseSync, chats: StandaloneChat[]): void {
  for (const chat of chats) if (chat?.id) saveChat(db, chat);
}

function importFile<T>(
  db: DatabaseSync,
  dir: string,
  file: string,
  save: (db: DatabaseSync, records: T[]) => void
): void {
  if (db.prepare("SELECT 1 FROM imports WHERE source = ?").get(file)) return;
  if (!fs.existsSync(path.join(dir, file))) return;
  let open = false;
  try {
    backUp(dir, file);
    const records = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    if (!Array.isArray(records)) throw new Error("expected a list");
    db.exec("BEGIN");
    open = true;
    save(db, records);
    db.prepare("INSERT INTO imports (source, imported_at) VALUES (?, ?)").run(
      file,
      new Date().toISOString()
    );
    db.exec("COMMIT");
    console.log(`[db] imported ${records.length} record(s) from ${file}`);
  } catch (e) {
    if (open) db.exec("ROLLBACK");
    // Not marked as imported, so a repaired file is picked up next launch.
    console.error(`[db] could not import ${file}: ${(e as Error).message}`);
  }
}

function importJson(db: DatabaseSync, dir: string): void {
  importFile<Project>(db, dir, PROJECTS_FILE, importProjects);
  importFile<StandaloneChat>(db, dir, CHATS_FILE, importChats);
}

export { importJson };
