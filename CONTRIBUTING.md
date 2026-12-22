# Contributing

Thank you for helping. You do not need to write code: a report that came out wrong, or your university's required chapters, is just as useful.

## Report a problem

Open an [issue](https://github.com/Faryaan-Khan/sommergram/issues/new/choose). Attach the smallest `model.json` that shows it. Remove names, student numbers and anything else private first.

## Change the tool

You need Node.js 18 or later.

```
git clone https://github.com/Faryaan-Khan/sommergram
cd sommergram
npm install
npm test
```

1. Say what you plan in an issue first, unless the change is small.
2. Make a branch from `main`, named for the change, such as `fix/er-arrows`.
3. Edit `src/`. Never edit `skills/project-report/scripts/` by hand, because `npm run bundle` writes it.
4. Add a test that fails without your change.
5. Run `npm run bundle` and `npm test`, and commit the bundle with your change. The checks on your pull request fail if it is out of date.
6. Add a line under "Unreleased" in `CHANGELOG.md`.
7. Open a pull request that says "Closes #12" for the issue it settles.

| Where | What |
| --- | --- |
| `src/check.mjs` | The rules that find gaps and contradictions |
| `src/diagrams/` | One file for each way of drawing |
| `src/docx.mjs` | The Word report |
| `src/mcp.mjs` | The server for assistants without a terminal |
| `skills/project-report/` | What the assistant reads |

## Writing rules

A rule needs a source, given beside it in `writing-rules.md`. Use your own words. Do not copy text or figures from books or standards, even short ones.

## Releases

Maintainers update the version in `package.json`, the three plugin manifests and `CHANGELOG.md` in one pull request, then push a tag such as `v0.2.0`. The release publishes itself once the tests pass.
