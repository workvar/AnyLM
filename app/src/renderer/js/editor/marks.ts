// Gutter marks: lines an AI wrote, and lines the tests ran. They move with the
// text while you type, and are replaced when the file is read again.
import { RangeSet, StateEffect, StateField, type Extension, type Text } from "@codemirror/state";
import { EditorView, gutter, GutterMarker } from "@codemirror/view";

export interface Marks {
  authors: Array<LineAuthor | null>;
  coverage: Array<number | null> | null;
}

class AuthorMarker extends GutterMarker {
  constructor(readonly author: LineAuthor) {
    super();
  }
  eq(other: AuthorMarker) {
    return other.author.editId === this.author.editId;
  }
  toDOM() {
    const mark = document.createElement("button");
    mark.className = "ed-author";
    mark.type = "button";
    mark.title = `Written by ${this.author.model || "an AI"}. Click for details.`;
    mark.setAttribute("aria-label", mark.title);
    return mark;
  }
}

class CoverageMarker extends GutterMarker {
  constructor(readonly ran: boolean) {
    super();
    this.elementClass = ran ? "ed-ran" : "ed-missed";
  }
  eq(other: CoverageMarker) {
    return other.ran === this.ran;
  }
}
const RAN = new CoverageMarker(true);
const MISSED = new CoverageMarker(false);

interface MarkSets {
  authors: RangeSet<GutterMarker>;
  coverage: RangeSet<GutterMarker>;
}

function buildSet<T>(doc: Text, values: T[], marker: (value: T) => GutterMarker | null): RangeSet<GutterMarker> {
  const ranges = [];
  for (let i = 0; i < Math.min(values.length, doc.lines); i++) {
    const made = marker(values[i]);
    if (made) ranges.push(made.range(doc.line(i + 1).from));
  }
  return RangeSet.of(ranges);
}

export const setMarks = StateEffect.define<Marks>();

const field = StateField.define<MarkSets>({
  create: () => ({ authors: RangeSet.empty, coverage: RangeSet.empty }),
  update(sets, transaction) {
    let next = sets;
    if (transaction.docChanged) {
      next = { authors: sets.authors.map(transaction.changes), coverage: sets.coverage.map(transaction.changes) };
    }
    for (const effect of transaction.effects) {
      if (!effect.is(setMarks)) continue;
      const { authors, coverage } = effect.value;
      next = {
        authors: buildSet(transaction.newDoc, authors, (a) => a && new AuthorMarker(a)),
        coverage: buildSet(transaction.newDoc, coverage || [], (hits) => (hits === null ? null : hits > 0 ? RAN : MISSED)),
      };
    }
    return next;
  },
});

export function markGutters(onAuthor: (author: LineAuthor) => void): Extension {
  return [
    field,
    gutter({
      class: "ed-authors",
      markers: (view: EditorView) => view.state.field(field).authors,
      domEventHandlers: {
        click(view, line) {
          view.state.field(field).authors.between(line.from, line.from, (_from, _to, marker) => {
            onAuthor((marker as AuthorMarker).author);
            return false;
          });
          return true;
        },
      },
    }),
    gutter({ class: "ed-coverage", markers: (view: EditorView) => view.state.field(field).coverage }),
  ];
}
