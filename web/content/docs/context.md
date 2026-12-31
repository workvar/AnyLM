Every chat in a project shares the same instructions and files. Set them up once, and you stop repeating yourself.

## Write project instructions

Open the command palette with `Mod Shift P`, choose **Project: Settings and context**, and fill in **Instructions**. Keep them short and concrete:

```text
This is an Express API in TypeScript with PostgreSQL.
- Run tests with "npm test". Run "npm run lint" before you finish.
- Database access goes in src/db. Routes never contain SQL.
- Money is stored in cents, as integers.
- Do not add packages without asking.
```

## Add files

In the same window, open **Context** and drop files there, or press **Add files**. AnyLM reads them, writes a short summary and stores them in a search index on your computer.

| Type | Examples |
| --- | --- |
| Documents | PDF, Word, PowerPoint, Markdown, text |
| Data | Excel, CSV, TSV, JSON |
| Images | Screenshots, diagrams, photos |
| Code and settings | Most languages, YAML, TOML, SQL, logs |

Images need a model that can see, such as `gemma3`. Pull one with Ollama first.

Each file can be up to 50 MB. When it shows **Searchable**, chats can use it.

## Example: build from a spec

1. Add `payment-spec.pdf` and `error-codes.xlsx` to the project's context.
2. Ask for the part you need:

```prompt
Using the payment spec, write a validator for the refund request in src/refunds/validate.ts. Return the error codes from the spreadsheet, and tell me which section each rule comes from.
```

AnyLM finds the parts of those files that match your question and sends only those to the model, so a long document does not fill its memory.

## If a file says "Summary only"

The search index could not be used, most often because the embedding model is missing. Pull it, then remove the file and add it again:

```bash
ollama pull nomic-embed-text
```

## Share between projects

Projects are separate by default. Under **Memory sharing** in the same window, **Knowledge flow** lets a project take from your general knowledge base, add to it, or both.
