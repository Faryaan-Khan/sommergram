# System models

The models in this chapter show the system from three sides: who uses it and for what, how work moves between people, and how objects interact in time. They use UML notation [@uml251].

## Use cases

{{ref:diagram:use-case}} shows the seven use cases and the actors outside the system boundary. Every other use case includes signing in, so no function is open to a person the university does not know. The two external services take part in use cases but never start one.

{{diagram:use-case}}

The tables that follow describe each use case as a main scenario with its alternatives, in the style recommended by Cockburn [@cockburn2001].

{{table:use-cases}}

## Returning an item

{{ref:diagram:AD-01}} follows one claim from start to finish across the three parties. The item is reserved as soon as a claim is made. This stops a second member from claiming it while the officer is deciding. If the proof does not agree, the item is released and can be claimed again.

{{diagram:AD-01}}

## Interactions

{{ref:diagram:SD-01}} shows how that reservation works. The item itself decides whether it can be reserved, and answers true to only one caller. This is what makes TC-06 pass when two claims arrive together.

{{diagram:SD-01}}

{{ref:diagram:SD-02}} shows the recording of a found item. The officer receives the item number before matching begins, so a slow email service cannot hold up the queue at the desk.

{{diagram:SD-02}}
