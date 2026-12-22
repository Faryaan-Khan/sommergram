<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.png">
    <img src="assets/logo.png" width="420" alt="Sommergram">
  </picture>
</p>

<p align="center"><b>Software engineering reports that add up.</b></p>

<p align="center">
  <a href="https://github.com/Faryaan-Khan/sommergram/actions/workflows/ci.yml"><img src="https://github.com/Faryaan-Khan/sommergram/actions/workflows/ci.yml/badge.svg?branch=main" alt="Test status"></a>
  <img src="https://img.shields.io/badge/works%20with-Claude%20%C2%B7%20Codex%20%C2%B7%20Gemini%20%C2%B7%20Cursor-17203A" alt="Works with Claude, Codex, Gemini and Cursor">
  <img src="https://img.shields.io/badge/node-18%2B-17203A" alt="Node.js 18 or later">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-FF6B35" alt="MIT licence"></a>
</p>

<p align="center">
  <a href="#install">Install</a> &middot; <a href="#use-it">Use it</a> &middot; <a href="#what-you-get">What you get</a> &middot; <a href="#what-it-checks">What it checks</a> &middot; <a href="examples/lost-and-found/report.docx">Sample report</a> &middot; <a href="CONTRIBUTING.md">Contribute</a>
</p>

<p align="center">
  <img src="docs/hero.png" alt="Your AI writes the report. Sommergram makes it add up. Four pages from a finished report: requirements, an activity diagram, a class diagram and a traceability matrix.">
</p>

Give your AI assistant a project idea or your code. Get a finished Word report with functional and non-functional requirements, UML and ER diagrams, use cases, test cases and a traceability matrix, all agreeing with each other.

Ask an AI for a project report and each part is written on its own. The use case diagram shows eight use cases and the text describes six. The class diagram has a table the database does not. "The system shall be fast" has no number and no test. Those are the first things an examiner finds.

Sommergram keeps every fact about your system in one file and draws every diagram and table from it. A checker then looks for gaps, and the final report does not build until the errors are gone.

> [!NOTE]
> The name joins Sommerville and diagram, because the rules start from Ian Sommerville's *Software Engineering*. Sommergram is an independent project. It is not affiliated with or endorsed by Ian Sommerville, his publisher or any other author cited here.

## Install

You need [Node.js](https://nodejs.org) 18 or later. Nothing else: no Java, no Graphviz, no Python, no account.

**Claude Code**

```
/plugin marketplace add Faryaan-Khan/sommergram
/plugin install sommergram@sommergram
```

**Codex**

```
codex plugin marketplace add Faryaan-Khan/sommergram
codex plugin add sommergram@sommergram
```

**Gemini CLI**

```
gemini skills install https://github.com/Faryaan-Khan/sommergram --path skills/project-report
```

**Cursor, GitHub Copilot and other coding assistants**

```
npx skills add Faryaan-Khan/sommergram
```

**Claude Desktop and any other app that runs local MCP servers**

```json
{
  "mcpServers": {
    "sommergram": { "command": "npx", "args": ["-y", "github:Faryaan-Khan/sommergram", "mcp"] }
  }
}
```

Reports made this way are saved in a `sommergram` folder in your home folder.

**The ChatGPT website** cannot run a local tool. Use Codex with your OpenAI account instead.

## Use it

Say what you want in your own words:

- "Write the project report for this code."
- "Turn this idea into requirements and diagrams: a booking system for a campus gym."
- "Check my report for gaps and contradictions."
- "I only need the ER diagram and data dictionary."

The report is built in Word, so you can edit it, and the contents page, figure list and page numbers are already filled in.

## What you get

| Part | Contents |
| --- | --- |
| Requirements | Stakeholders, functional requirements with acceptance conditions, non-functional requirements with a measure and a target |
| Behaviour | Use case diagram and descriptions, activity diagrams with swimlanes, sequence diagrams |
| Design | Architecture, class diagram, ER diagram, data dictionary |
| Testing | Test cases and a matrix from each requirement to its use case, component and test |
| Document | Cover, abstract, contents, lists of figures and tables, glossary, IEEE or APA references |

Every diagram below was drawn by Sommergram from the same file.

<table>
  <tr>
    <td width="50%"><img src="docs/use-case.png" alt="Use case diagram"></td>
    <td width="50%"><img src="docs/sequence.png" alt="Sequence diagram"></td>
  </tr>
  <tr>
    <td align="center">Use case</td>
    <td align="center">Sequence</td>
  </tr>
  <tr>
    <td><img src="docs/class.png" alt="Class diagram"></td>
    <td><img src="docs/architecture.png" alt="Architecture diagram"></td>
  </tr>
  <tr>
    <td align="center">Class</td>
    <td align="center">Architecture</td>
  </tr>
</table>

See the whole [sample report](examples/lost-and-found/report.docx) and the [files it was built from](examples/lost-and-found).

## What it checks

- Every requirement is met by a component and covered by a test.
- Every non-functional requirement has a number.
- Vague words such as "fast" and "user-friendly" are flagged.
- Messages in sequence diagrams exist as methods in the class diagram.
- Every ID, figure, table and source mentioned in the text exists.
- A test marked as passed has a real result and a date.

The writing rules come from Ian Sommerville's *Software Engineering* (10th edition), ISO/IEC/IEEE 29148, ISO/IEC 25010, UML 2.5.1, Cockburn's *Writing Effective Use Cases* and the C4 model. They are in our own words, with the source beside each one, in [writing-rules.md](skills/project-report/references/writing-rules.md).

## What it will not do

It does not make up test results, survey answers, interviews, features or sources. Anything missing is marked `[TODO]`, and the final report will not build until you fill it in. You are the author: check your university's rules on AI assistance and declare it where you have to.

## Contribute

Bug reports, diagram types and report conventions from your own university are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md), or look at the [open issues](https://github.com/Faryaan-Khan/sommergram/issues). What changed in each version is in the [changelog](CHANGELOG.md).

## Licence

MIT. The bundled libraries and fonts keep their own licences, listed in [THIRD-PARTY.md](THIRD-PARTY.md).
