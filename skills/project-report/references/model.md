# The model file

`model.json` holds every fact that appears in more than one place. Lists may be empty. Names link things together, so spell them the same everywhere. Lists stay lists even with one entry, and operations, attributes, columns and alternatives are objects, never plain text. Every title, name and definition that the report prints is required.

## Cover and style

```json
"meta": { "title": "", "subtitle": "", "system": "short name for the use case boundary",
  "authors": [{ "name": "", "id": "" }], "institution": "", "department": "", "degree": "", "module": "", "supervisor": "", "date": "" },
"style": { "font": "Times New Roman", "size": 12, "lineSpacing": 1.5,
  "margins": { "top": 2.54, "bottom": 2.54, "left": 2.54, "right": 2.54 },
  "numberedHeadings": true, "justify": false, "citations": "ieee" }
```

Margins are in centimetres. `citations` is `ieee` for [1] or `apa` for (Name, Year).

## People and requirements

```json
"glossary": [{ "term": "", "definition": "" }],
"stakeholders": [{ "name": "", "interest": "" }],
"actors": [{ "name": "Member", "kind": "primary", "description": "" }],
"requirements": {
  "functional": [{ "id": "FR-01", "title": "", "statement": "The system shall ...", "priority": "Must", "source": "", "acceptance": "" }],
  "nonFunctional": [{ "id": "NFR-01", "category": "Security", "statement": "The system shall ...", "metric": "what is measured", "target": "value that passes", "verification": "how it is checked", "priority": "Must" }]
}
```

An actor's `kind` is `primary` (drawn on the left), or `secondary` or `system` (drawn on the right). Priorities are `Must`, `Should`, `Could` and `Won't`.

## Use cases

```json
"useCases": [{ "id": "UC-01", "name": "", "actors": ["Member"], "requirements": ["FR-01"], "trigger": "", "precondition": "",
  "main": ["step", "step"], "alternatives": [{ "at": 2, "when": "condition", "steps": ["step"] }],
  "postcondition": "", "includes": ["UC-02"], "extends": ["UC-03"] }]
```

`at` is the main step the alternative branches from. `includes` lists the cases this one always uses. `extends` lists the case this one sometimes adds to.

## Activity diagrams

```json
"activities": [{ "id": "AD-01", "title": "", "useCase": "UC-01",
  "nodes": [{ "id": "a", "type": "action", "text": "", "lane": "Member" }],
  "flows": [{ "from": "a", "to": "b", "guard": "yes" }] }]
```

Node types are `start`, `end`, `action`, `decision`, `merge`, `fork` and `join`. Give every node a `lane` for swimlanes, or none of them. Lanes appear in the order they are first used, so list nodes to put neighbours that exchange work side by side. Up to four lanes and about 14 nodes fit on a page.

## Sequence diagrams

```json
"sequences": [{ "id": "SD-01", "title": "", "useCase": "UC-01",
  "participants": [{ "name": "Member", "kind": "actor" }, { "name": "ClaimService", "kind": "control" }],
  "messages": [
    { "from": "Member", "to": "ClaimService", "text": "submitClaim(item)" },
    { "from": "ClaimService", "to": "Member", "text": "claim number", "type": "return" },
    { "fragment": "alt", "branches": [{ "guard": "valid", "messages": [] }, { "guard": "not valid", "messages": [] }] }
  ] }]
```

Participants must be actors, classes or architecture components. Kinds are `actor`, `boundary`, `control`, `entity` and `database`. Message types are `sync` (default), `async` and `return`. A message written as `name(...)` to a class must be one of its operations. Fragments are `alt`, `opt`, `loop` and `par`, and can be nested. Five or six participants fit on a page.

## Architecture

```json
"architecture": { "title": "", "components": [{ "id": "web", "name": "", "kind": "component", "technology": "", "group": "Presentation layer", "responsibility": "", "requirements": ["FR-01"] }],
  "links": [{ "from": "web", "to": "api", "label": "HTTPS" }] }
```

Kinds are `component`, `database` and `external`. `requirements` feeds the traceability matrix.

## Classes and tables

```json
"classes": [{ "name": "Claim", "stereotype": "entity", "abstract": false, "table": "claim",
  "attributes": [{ "name": "status", "type": "String", "visibility": "private" }],
  "operations": [{ "name": "approve", "params": "reason: String", "returns": "void", "visibility": "public" }] }],
"classRelations": [{ "from": "Item", "to": "Claim", "type": "composition", "fromMultiplicity": "1", "toMultiplicity": "0..*", "label": "receives" }],
"tables": [{ "name": "claim", "joinTable": false, "columns": [
  { "name": "id", "type": "INT", "pk": true, "description": "" },
  { "name": "item_id", "type": "INT", "fk": "item.id", "null": false, "unique": false, "description": "", "relation": "optional line label" }] }]
```

Relation types are `association` (add `"navigable": true` for an arrow), `aggregation`, `composition`, `inheritance`, `realization` and `dependency`. For aggregation and composition, `from` is the whole. For inheritance and realization, `from` is the child. Relationship lines in the ER diagram come from the foreign keys.

## Views

Split a crowded diagram into parts, each placed with its own marker:

```json
"views": [{ "id": "VW-01", "kind": "class", "title": "Claim classes", "include": ["Claim", "ClaimService"] }]
```

`kind` is `use-case` (include use case IDs), `class` or `er` (include names).

## Tests and sources

```json
"tests": [{ "id": "TC-01", "title": "", "requirements": ["FR-01"], "steps": [""], "expected": "", "actual": "", "date": "", "status": "Planned" }],
"references": [{ "key": "sommerville2016", "short": "Sommerville", "year": 2016, "text": "I. Sommerville, *Software Engineering*, 10th ed. Pearson, 2016." }]
```

Statuses are `Planned`, `Pass`, `Fail` and `Blocked`. Write `text` in the citation style the university requires.
