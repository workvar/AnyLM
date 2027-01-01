// Works out which AI edit each line of a file came from, by replaying the
// recorded edits. Lines a person wrote or changed have no author.
import { diffLines, linesOf } from "./line-diff";
import * as edits from "./store";

type Owners = Array<LineAuthor | null>;

/** Carry line owners from one version of a file to the next. */
function carry(lines: string[], owners: Owners, next: string[], added: LineAuthor | null): Owners {
  const result: Owners = new Array(next.length).fill(added);
  for (const op of diffLines(lines, next)) {
    if (op.type === "same") result[op.after!] = owners[op.before!];
  }
  return result;
}

function lineAuthors(projectId: string, path: string, text: string): Owners {
  let lines: string[] = [];
  let owners: Owners = [];
  const move = (next: string[], added: LineAuthor | null) => {
    owners = carry(lines, owners, next, added);
    lines = next;
  };
  for (const edit of edits.forFile(projectId, path)) {
    move(linesOf(edit.before), null);
    move(linesOf(edit.after), {
      editId: edit.id,
      model: edit.model,
      prompt: edit.prompt,
      at: edit.created_at,
    });
  }
  move(linesOf(text), null);
  return owners;
}

export { lineAuthors };
