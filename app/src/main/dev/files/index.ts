// The explorer and the editor: project files, with AI authorship and coverage.
import type { DevHandlers } from "../types";
import * as coverage from "../coverage";
import { lineAuthors } from "../edits/authors";
import { linesOf } from "../edits/line-diff";
import { listFiles, readText, resolveIn } from "../folder";
import { status } from "./git";
import { search } from "./search";
import * as write from "./write";

const handlers: DevHandlers = {
  "files.list": ({ root }) => listFiles(root),
  "files.read": ({ project, root }, { path }) => {
    resolveIn(root, path); // explains a path outside the project
    const text = readText(root, path);
    if (text === null) throw new Error("this file is missing, not text, or larger than 2 MB");
    return {
      path,
      text,
      authors: lineAuthors(project.id, path, text),
      coverage: coverage.forFile(root, path, linesOf(text).length),
    };
  },
  "files.save": ({ root }, { path, text, opened }) => write.save(root, path, String(text), opened),
  "files.create": ({ root }, { path, folder }) => write.create(root, String(path || ""), !!folder),
  "files.rename": ({ project, root }, { path, to }) => write.rename(project.id, root, path, String(to || "")),
  "files.trash": ({ root }, { path }) => write.trash(root, path),
  "files.reveal": ({ root }, { path }) => write.reveal(root, path),
  "files.search": ({ root }, options) => search(root, options),
  "git.status": ({ root }) => status(root),
};

export { handlers };
