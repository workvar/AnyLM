`Mod` is Command on macOS, and Ctrl on Windows and Linux.

## Go to a file or line

Press `Mod P` and type part of a file's name. Add a colon and a number to open it at that line:

```text
total.ts:42
```

## Run any command

Press `Mod Shift P`, or type `>` in the same box, and enter part of a command's name. Every Dev tool and settings page is listed there too, so `> coverage` opens test coverage.

![The command palette, open over the editor](/screenshots/palette.webp)

## Find and replace in a file

Press `Mod F`. Open the arrow on the left to replace as well. The buttons beside the box match case, match whole words, or read your text as a regular expression.

## Find in every file

Press `Mod Shift F`. With the `.*` button on, this finds each place that logs to the console:

```text
console\.(log|debug)\(
```

Click a result to open that line.

## Work with files

Right-click in the explorer to create, rename, move or trash a file or folder. Trashed files go to your computer's trash. File names are colored when git sees them as new or changed.

If a file changed on disk since you opened it, AnyLM asks before it saves over it.

## Write with the AI

The editor has no autocomplete from an AI. Ask in the chat with `Mod L` instead. The model reads the file from disk, so save your changes first with `Mod S`.
