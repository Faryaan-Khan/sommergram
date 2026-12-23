# Changelog

Versions follow [Semantic Versioning](https://semver.org).

## [Unreleased]

### Added

- A warning when a total in the text, such as "twelve functional requirements", differs from the model.
- An error for missing text that the report would print, such as the condition of an alternative. A draft shows it as unfinished.
- A warning when the report has a reference list with nothing in it.
- The full licences of the bundled libraries and fonts, in every copy of the skill.

### Fixed

- `[TODO: ...]` in `model.json`, for example in the author's name, did not block the final build and was not highlighted on the cover.
- A vague target such as "every page loads fast" was accepted because it contains "every", and "small" because it contains "all".
- A value of the wrong kind in `model.json`, such as a name where a list belongs, crashed the tool or left blanks. It is now explained in words.
- `THIRD-PARTY.md` named libraries that are not included and left out some that are.

## [0.1.0] - 2026-12-23

The first version.

### Added

- One skill that writes a whole software engineering report, or only the part you ask for.
- Use case, activity, sequence, class, ER and architecture diagrams, drawn without Java, Graphviz or Python.
- A finished Word report with a cover, contents, lists of figures and tables, glossary and IEEE or APA references.
- A checker that finds gaps and contradictions between requirements, diagrams, tests and text, and stops the final build until they are fixed.
- Plugins for Claude Code and Codex, a skill for Gemini CLI, Cursor and GitHub Copilot, and an MCP server for apps without a terminal.
- A complete sample report about a campus lost and found system.

### Tested

- Automatic tests on Windows, Mac and Linux, with Node.js 18, 22 and 24.

### Known limits

- Page layout was checked in LibreOffice, not yet in Microsoft Word.
- A university's own Word template cannot be used yet. Fonts, margins, spacing and chapters can be set.
