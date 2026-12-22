# Working on this repository

This repository is a skill that writes software engineering reports. If you were asked to write or check a report, follow `skills/project-report/SKILL.md`.

If you are changing the tool:

- Edit `src/`, never `skills/project-report/scripts/`, which `npm run bundle` generates. Commit both.
- Run `npm run bundle` and then `npm test`.
- A new rule in the checker needs a test, and a source in `skills/project-report/references/writing-rules.md`.
- Do not copy text from books or standards. Use your own words and cite the chapter or clause.
- Users install nothing except Node.js, so a new library must work inside the bundle.
