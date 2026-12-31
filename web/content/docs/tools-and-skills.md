## Add a tool

A tool is one thing a model can do: a command or a web request. Open **Settings > Tools** and press **New tool**.

### Example: run one test file

| Field | Value |
| --- | --- |
| Name | `run_test_file` |
| Description | `Run the tests in one file and return the result` |
| Kind | Shell command |
| Command | `npx vitest run {file}` |
| Parameters | `file \| Path of the test file \| required` |

AnyLM replaces `{file}` with what the model sends, already quoted, so do not add quotes of your own. Models choose a tool by its description, so say when to use it.

### Example: search your own service

| Field | Value |
| --- | --- |
| Name | `search_tickets` |
| Description | `Search our support tickets by keyword` |
| Kind | HTTP request |
| URL | `http://localhost:8080/tickets?q={query}` |
| Method | GET |
| Parameters | `query \| Words to search for \| required` |

Shell tools always ask before they run. HTTP tools ask unless their method is GET.

## Add a skill

A skill is a set of instructions, with the tools they need. Open **Settings > Skills** and press **New skill**.

**Name:** `Migration review`

**Instructions:**

```text
When asked to review a database migration:
1. Read the migration, and the code that uses its tables.
2. Check for locks on large tables, lost data and a missing way back.
3. List problems, worst first, with the file and line.
4. Do not change any files.
```

Under **Tools this skill can use**, select `read_file` and `find_files`. Then ask in a chat that has tools on:

```prompt
Review the migration in db/migrations/0042_split_orders.sql.
```

## Built-in skills

AnyLM comes with skills for web research, Google Calendar and Outlook. They are off until you turn them on. The calendar and mail skills need you to [sign in](/docs/privacy-and-accounts) and connect that account.
