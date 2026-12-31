## Install

1. Install [Ollama](https://ollama.com/download). It runs the models.
2. [Download AnyLM](/download) for macOS, Windows or Linux, and open it.
3. Choose **Continue without signing in**. You can add an account later if you need one.

## Pull two models

You need one model that writes code, and one small model that lets AnyLM search your files.

```bash
ollama pull qwen2.5-coder:7b
ollama pull nomic-embed-text
```

You can also do this in AnyLM, under **Settings > Models**, which shows which models fit your computer's memory.

> To change files, a model needs tool calling. If yours answers with code but never edits a file, pick one from Ollama's [list of models with tools](https://ollama.com/search?c=tools).

## Open your code

1. Press `Mod Shift N` to create a project. `Mod` is Command on macOS, and Ctrl on Windows and Linux.
2. Give it a name, and set **Storage location** to the folder that holds your code.
3. Leave **Start from** on **An empty folder**. AnyLM adds nothing to a folder that already has files.
4. Press **Create**. The project's settings open, where you can add [instructions and files](/docs/context), or press **Done** to skip that.

![A project open in AnyLM, with files on the left, code in the middle and chat on the right](/screenshots/editor.webp)

Files are on the left, code is in the middle and the chat is on the right. The bar at the bottom shows your git branch and whether Ollama and **Memory**, the search index, are running.

## Ask your first question

Open the chat with `Mod L`, pick your model and turn on tools with the wrench button below the message box, so that the model can read your files. Then ask:

```prompt
Read this project and explain what it does, which file starts it, and how I run its tests.
```

## Check that everything is installed

Open **Setup check** under Dev tools in the side bar. It looks for missing programs, wrong versions, packages you have not installed and keys missing from `.env`. Where one command fixes a problem, press **Copy** and run it in your terminal.
