## No models, or Ollama is not running

Check that Ollama answers:

```bash
ollama list
```

If that fails, start the Ollama app, or run `ollama serve`. If it works but the list is empty, [pull a model](/docs/getting-started#pull-two-models).

## The AI shows code but does not change files

- Check that tools are on. The wrench button below the message box is green when they are.
- Use a model with tool calling, from [Ollama's list](https://ollama.com/search?c=tools).
- Ask for the change directly, and name the file: "Edit `src/app.ts` and add ...".

## Answers are slow, or a run stops by itself

Choose a smaller model, or lower **Context size** in **Settings > General**. If **Load cutoff** is on, AnyLM stops a reply when your computer's memory is nearly full. Closing other programs helps.

## The AI forgets what I said earlier

The chat no longer fits in the model's memory. Press **Compact**, start a new chat, or raise **Context size**. Put facts that always matter in the [project's instructions](/docs/context#write-project-instructions).

## A context file says "Summary only"

Pull the embedding model, then remove the file and add it again:

```bash
ollama pull nomic-embed-text
```

## The test browser will not open my page

It opens only addresses on your own computer, such as `http://localhost:3000`. Check that your app is running and the port is right.

## Test coverage is empty

Your test command has to write a report file. [These commands](/docs/debugging#see-which-lines-your-tests-miss) do.

## The local API does not answer

AnyLM has to be open. Check it with:

```bash
curl http://127.0.0.1:3227/health
```

If another program uses port 3227, close it and restart AnyLM.

## What AnyLM does not do yet

- There is no terminal in the app. Models can run commands, but you use your own terminal.
- There is no autocomplete from a language server, and no step-by-step debugger.
- It does not use cloud models.

Found a bug? [Report it on GitHub](https://github.com/workvar/AnyLM/issues).
