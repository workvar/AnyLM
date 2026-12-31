// Which files git reports as changed, for the tree and the tabs.
let letters: Record<string, string> = {};

export function setGitFiles(files: Record<string, string>): void {
  letters = files;
}

/** The class that colours a file name, or nothing. */
export const gitClass = (path: string): string => (letters[path] ? ` git-${letters[path]}` : "");
