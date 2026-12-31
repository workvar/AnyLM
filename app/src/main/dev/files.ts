// The code viewer: project files with AI authorship and test coverage.
import type { DevHandlers } from "./types";
import * as coverage from "./coverage";
import { lineAuthors } from "./edits/authors";
import { linesOf } from "./edits/line-diff";
import { listFiles, readText, resolveIn } from "./folder";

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
};

export { handlers };
