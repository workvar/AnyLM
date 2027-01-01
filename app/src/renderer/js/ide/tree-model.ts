// Turns the project's list of paths into folders for the explorer.
export interface TreeFolder {
  path: string;
  name: string;
  folders: TreeFolder[];
  files: Array<{ path: string; name: string }>;
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

/** `folders` adds folders that are still empty, which no file path mentions. */
export function buildTree(files: string[], folders: Iterable<string> = []): TreeFolder {
  const root: TreeFolder = { path: "", name: "", folders: [], files: [] };
  const known = new Map<string, TreeFolder>([["", root]]);
  const folderAt = (path: string): TreeFolder => {
    const found = known.get(path);
    if (found) return found;
    const cut = path.lastIndexOf("/");
    const folder: TreeFolder = { path, name: path.slice(cut + 1), folders: [], files: [] };
    known.set(path, folder);
    folderAt(cut < 0 ? "" : path.slice(0, cut)).folders.push(folder);
    return folder;
  };
  for (const path of folders) folderAt(path);
  for (const path of files) {
    const cut = path.lastIndexOf("/");
    folderAt(cut < 0 ? "" : path.slice(0, cut)).files.push({ path, name: path.slice(cut + 1) });
  }
  for (const folder of known.values()) {
    folder.folders.sort(byName);
    folder.files.sort(byName);
  }
  return root;
}

/** The folders that lead to a file, outermost first. */
export function parentsOf(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_part, i) => parts.slice(0, i + 1).join("/"));
}
