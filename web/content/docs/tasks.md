## Give a task to a model

Open **Tasks** under Dev tools. Enter what needs doing, add details, choose a model and a role, and press **Add task**. Press **Start**, and the model works in its own chat. When it finishes, the task moves to **To review**.

![The task board, with columns for work to do, in progress, to review and done](/screenshots/tasks.webp)

| Role | What it is told to do |
| --- | --- |
| **Coder** | Make the change, keep it small and match the existing code |
| **Planner** | Write a plan, and change nothing |
| **Reviewer** | List problems, worst first, and change nothing |
| **Tester** | Run and check it, and report what works and what fails |
| **Writer** | Write or update the documentation |

Assign a task to **Me** to keep your own work on the same board.

## Example: plan, build, review

Split a larger change into three tasks, and read each result before you start the next.

1. **Planner:** `Plan how to add rate limiting to the public routes`
2. **Coder:** `Add rate limiting to the public routes`, with the plan you agreed on pasted into the details
3. **Reviewer:** `Review the rate limiting in src/middleware`

A task can still stop to ask for permission. If it seems stuck, press **Open chat**.

## Find the best model for your code

**Model tests** ask the same questions of several models and score the answers. Under **Add a test**, fill in:

- **Prompt:** `Which function calculates an order's total, and in which file?`
- **Project files to include:** `src/orders/total.ts`
- **Reply must contain:** the text a right answer has to include, one per line

```text
orderTotal
src/orders/total.ts
```

- **Reply must not contain:** text that shows a wrong answer, if you know some

Capital letters do not matter. For a regular expression, put it between slashes, such as `/total\w*/i`.

Select the models and press **Run tests**. You get a score for each model, with its speed.

## Compare two sets of instructions

Fill in **Instructions A** and **Instructions B**, then run the same tests. For example, compare no instructions with:

```text
Answer in one sentence. Name the file and the function.
```

Keep the version that scores better, and put it in the project's instructions.
