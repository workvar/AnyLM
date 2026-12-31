## See which lines an AI wrote

The editor marks lines written by an AI with a purple line beside them. Click it to see the model, the time and the request behind them, then choose **See the edit** for the full change.

## Keep or undo a change

**AI edits**, under Dev tools, lists every file an AI wrote.

1. Press **Show changes** to compare the old and new lines.
2. Press **Keep** to mark it as reviewed, or **Undo** to put the old version back.

![The AI edits page, with a file's old and new lines](/screenshots/edits.webp)

> Files changed by a shell command, such as a code formatter, are not listed. Commit before large changes, so that git can always take you back.

## Turn a correction into a rule

When you undo an edit, AnyLM asks what was wrong. Your answer becomes a suggested rule for the project. If you rewrote the AI's lines instead, press **Suggest a rule** on that edit.

For example, an AI adds a date library, you undo the edit and answer:

```text
We already have formatDate in src/lib/dates.ts.
```

The suggestion might read:

```text
Use the helpers in src/lib/dates.ts for dates, and do not add date libraries.
```

A suggested rule does nothing until you approve it. Open **Rules**, change the wording if you like, and press **Approve**. From then on, every chat in the project gets it. **Turn off** stops a rule without deleting it.

## Write a rule yourself

Type it under **Rules** and press **Add rule**. Good rules say what to do:

```text
Every new route needs a test for the success case and one for bad input.
```
