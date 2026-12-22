# Chapters

Files in `chapters/` are joined in name order. A file whose name starts with `front-`, or a number and then `front-`, goes before the contents page. The cover, contents, list of figures and list of tables are made automatically.

## What each chapter has to answer

| Chapter | The reader's question |
|---|---|
| Abstract | What was the problem, what was done, how was it judged, and what was the result? |
| Introduction | Why does this matter, to whom, and what exactly is attempted and left out? |
| Background | What already exists, what does it lack, and which process was followed and why? |
| Requirements | What must the system do, how well, for whom, and in what order of importance? |
| System models | Who uses it for what, and how does work flow? |
| Design | How is it structured, why that way, and what was rejected? |
| Implementation | Which problems were hard, and how were they solved? |
| Testing | What was tested, what happened, and is every requirement covered? |
| Conclusion | Was each objective met, what are the limits, and what comes next? |

For an SRS on its own, keep the introduction, requirements, system models and glossary. For a design document, keep the introduction, a summary of requirements, design and the traceability table. Leave out Implementation when nothing has been built, and say so in the introduction.

## Markdown that works

Headings `#` to `####`, paragraphs, `**bold**`, `*italic*`, `` `code` ``, lists, tables, `>` quotes, fenced code and web links. Add `{-}` after a heading to leave it unnumbered. Put `Table: caption` directly under a Markdown table to number it.

Each of these goes on a line of its own:

| Marker | Inserts |
|---|---|
| `{{diagram:use-case}}` | A diagram. Keys: `use-case`, `class`, `er`, `architecture`, or an ID such as `AD-01`, `SD-01`, `VW-01` |
| `{{table:functional}}` | A table. Keys: `functional`, `non-functional`, `stakeholders`, `actors`, `use-cases`, `components`, `data-dictionary`, `tests`, `traceability`, `glossary`, or one use case ID |
| `{{image:screens/home.png\|Home page}}` | A PNG or JPEG from the report folder, with its caption |
| `{{references}}` | The reference list |
| `{{pagebreak}}` | A new page |

Add a caption to a diagram or table with `|`, as for an image. Inside a sentence:

- `{{ref:diagram:use-case}}`, `{{ref:table:functional}}` and `{{ref:image:screens/home.png}}` become "Figure 1" or "Table 2".
- `[@key]` cites a source from `references`. `[@one; @two]` cites two.
- `[TODO: ...]` marks missing information. It is highlighted in a draft and blocks the final build.

Refer to every figure in the text before it appears.
