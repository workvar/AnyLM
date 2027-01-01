## Let it work in your files

Turn on tools with the wrench button below the message box. With tools on, a model can read, write, move and delete files in the project, run commands, search the web and test your app. With tools off, it only answers.

AnyLM asks whether you want tools for this chat only, or for all new ones too.

## Requests that work well

Local models are smaller than cloud models, so be specific. Name the file, the behavior you want and how to check it.

```prompt
In src/orders/total.ts, the discount is applied after tax. Apply it before tax, and update the tests. Run npm test and show me the result.
```

```prompt
Find every place that reads process.env directly. List the files and variables. Do not change anything.
```

```prompt
Write a README section on running this project locally. Take the commands from package.json, and do not invent any.
```

A chat keeps the model it started with, so start a new one to change models. Start a new chat for each new subject too. Old messages use up the model's memory and can pull it off course.

## Decide what it may run

Reading is always allowed. These actions ask first: writing, moving, copying or deleting files, running a command, opening an app or link, opening your app in the test browser, creating a document, and sending anything other than a plain web request.

| Button | What it does |
| --- | --- |
| **Allow** | Runs it once |
| **This session** | Stops asking for this tool until you quit AnyLM |
| **Always here** | Stops asking for this tool in this project |
| **Deny** | Does not run it, and tells the model you said no |

> **Always here** on the shell tool lets the model run any command in that project without asking. Commands can reach files outside the project, so use it with care.

## Attach something to one message

Press **+** to attach an image, a document, a folder or a photo from your camera. It belongs to that chat only. For files that every chat should know, [add them to the project](/docs/context).

## When a chat gets long

The meter by the message box shows how full the model's memory is. When it runs high, press **Compact**. AnyLM writes a summary and continues in a new chat that starts from it.

To give models more room, raise **Settings > General > Context size**. Larger sizes need more memory.

## Several agents at once

On a complex request, AnyLM can plan the steps, run some side by side and combine the results. You can follow each step in the chat. Turn this on or off, and choose a model for each part of the work, under **Agents** in **Settings > General**.
