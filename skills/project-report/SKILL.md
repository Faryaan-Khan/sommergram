---
name: project-report
description: Writes software engineering project documents and builds them as a finished Word report, with functional and non-functional requirements, use case, activity, sequence, class, ER and architecture diagrams, test cases and a traceability matrix that all agree. Use for a final year project, capstone, FYP or coursework report, an SRS or design document, UML or ER diagrams for a report, or to check an existing report folder for gaps and contradictions.
argument-hint: "[project idea, code folder, or 'check']"
---

# Project report

Everything factual about the system goes in one file, `model.json`. The tool draws every diagram and table from it, so a use case, a class and a test cannot disagree by accident. The prose lives in `chapters/*.md` and refers to the model.

The tool is `scripts/report.mjs` in this skill's folder. It needs Node.js 18 or later and nothing else. Run it with the full path:

```
node "<this skill's folder>/scripts/report.mjs" init report
node "<this skill's folder>/scripts/report.mjs" check report
node "<this skill's folder>/scripts/report.mjs" diagrams report
node "<this skill's folder>/scripts/report.mjs" build report [--draft]
```

If Node.js is missing, say so and point to nodejs.org. Do not work around it.

## What must never be invented

A project report is assessed as the author's own account of real work. Leave a `[TODO: what is needed]` marker, which blocks the final build, instead of inventing any of these:

- test results, measurements, survey answers, interviews or user feedback
- features that the code does not have
- sources, or claims about what a source says
- names, student numbers, supervisors or dates

A test that has not been run has the status `Planned`. `Pass` and `Fail` need the actual result and its date. Once, before the first build, remind the author to check their university's rules on AI assistance and to declare it where required.

## Steps

1. **Find out what exists.** Read any brief, template, marking scheme, notes or code first. If there is code, describe what it does now, and get classes, tables and components from the code itself. Then ask, in one message, only for what is missing and changes the report: the problem and its users, what is built and what is only planned, the required chapters or template, and the cover details. If the author wants to move on, continue with stated assumptions.
2. **Create the folder** with `init`, unless there is one. Set `style` from the university's template. Rename, add or remove chapters to match the brief. The brief wins over this skill's defaults.
3. **Requirements first.** Read [references/writing-rules.md](references/writing-rules.md). Fill in stakeholders, actors, and functional and non-functional requirements. Show the author the list and get their agreement before drawing anything, because every later part depends on it.
4. **Then the models**, in this order: use cases, activities, architecture, classes, tables, sequences, tests. Read [references/model.md](references/model.md) for the format. Choose only diagrams that explain something: one activity or sequence diagram for each use case with real branching or cooperation, not one for every use case.
5. **Check** and fix the errors at their cause. Do not delete a requirement or loosen a link only to silence a message. Judge each warning, and tell the author which ones you left and why.
6. **Look at every diagram.** Run `diagrams` and open the PNG files. Fix crossed or crowded ones by splitting them into `views`. `build` also names any figure whose text would print too small.
7. **Write the chapters** following [references/chapters.md](references/chapters.md). Write the abstract last.
8. **Build.** Use `--draft` while anything is unfinished. The final build needs zero errors. Give the author the file, what is still theirs to supply, and any assumption you made.

For a request that is only for requirements, one diagram or a check, do just those steps.

## When the author asks for a check

Run `check`, then read the report as an examiner would. The tool finds broken links and missing parts. It cannot tell whether a requirement is the right one, whether a design reason holds, or whether the text says something the evidence does not support. Report those too, most serious first, each with its location and a suggested fix. Change nothing until asked.
