# Writing rules

The rules are in this project's own words. The source column says where the idea comes from. "House rule" means that this tool chose it. "SE" is Ian Sommerville, *Software Engineering*, 10th edition. Cite a source in a report only after the author has access to it and can confirm what it says.

## Requirements

| Rule | Source |
|---|---|
| Separate what the system does (functional) from limits on how it does it (non-functional). | SE ch. 4 |
| Write one requirement per sentence, in one consistent form: "The system shall ...". | SE ch. 4; ISO/IEC/IEEE 29148:2018 |
| For behaviour with a trigger, put the condition first: "When a claim is approved, the system shall email the member." | EARS (Mavin et al., 2009) |
| State what is needed, not the technology, unless the technology is a real constraint. | ISO/IEC/IEEE 29148:2018 |
| Give every requirement a source: the stakeholder or rule that needs it. | SE ch. 4 |
| Give every non-functional requirement a measure and a target. Replace "fast" with, for example, "95% of searches finish within 2 seconds with 200 active users". | SE ch. 4 |
| Look for non-functional requirements in three places: the product, the organisation and outside rules such as law. | SE ch. 4 |
| Name quality categories from the current model: functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility, safety. | ISO/IEC 25010:2023 |
| Set priorities with Must, Should, Could and Won't. If everything is a Must, nothing has been prioritised. | MoSCoW (DSDM) |
| Before design, ask of the set: is it what users need, free of conflict, complete, achievable and testable? | SE ch. 4 |
| Say where stakeholders' needs conflict and how the conflict was settled. | House rule |

A target needs a reason. If the number is a guess, call it an assumption in the text.

## Models

| Rule | Source |
|---|---|
| Show the system from different sides: its surroundings, its interactions, its structure and its behaviour. | SE ch. 5 |
| Name a use case with a verb and a goal the actor cares about, such as "Claim item", not a screen or button. | Cockburn, *Writing Effective Use Cases* |
| Write the main scenario as numbered steps, then branch alternatives from the step where they occur. | Cockburn |
| An actor is a role outside the system. An external service can be one. The system's own database cannot. | UML 2.5.1 |
| Use «include» for behaviour that always happens, and «extend» for behaviour that sometimes does. The include arrow points to the included case. The extend arrow points to the case being extended. | UML 2.5.1 |
| Use composition only when the part cannot outlive the whole. If unsure, use an association. | UML 2.5.1 |
| Label every branch leaving a decision. | UML 2.5.1 |
| Use the same name for the same thing in every diagram and in the text. | House rule |
| Give each diagram one question to answer. Split it when it answers two. | House rule |

## Design

| Rule | Source |
|---|---|
| Choose the architecture from the most important non-functional requirements, and say which ones. | SE ch. 6 |
| Name the pattern used, such as layered, client-server, repository, pipe and filter, or MVC, and what it costs here. | SE ch. 6 |
| Describe at least one alternative that was rejected, and why. | House rule |
| Give each piece of data one home. If a value is repeated on purpose, say why. | Relational normalisation (Codd) |

## Tests

| Rule | Source |
|---|---|
| Plan both kinds: tests that show a requirement is met, and tests that try to break the system. | SE ch. 8 |
| Give each requirement at least one test that would fail if the requirement were not met. | SE ch. 8 |
| Test limits and invalid input as well as normal use. | SE ch. 8 |
| Report failures. An explained failure is better evidence than a table where everything passes. | House rule |
| Passing tests do not prove that there are no defects. Do not claim that they do. | Dijkstra, cited in SE ch. 8 |

## Prose

- Say what a figure shows and why it matters. Do not repeat its labels in sentences.
- Give the reason for each decision, and what it cost.
- Prefer short, direct sentences. Cut praise of the project.
- Use the past tense for work that was done, the present for what the system does, and the future only for work not done yet.
- Do not explain textbook ideas at length. Apply them to this project.
