# Requirements

A requirement states what the system must do, or a limit on how it does it. This chapter follows the usual division into functional and non-functional requirements [@sommerville2016] and the advice in ISO/IEC/IEEE 29148 that each requirement should be singular and verifiable [@iso29148].

## Stakeholders

{{ref:table:stakeholders}} lists the people whose needs shaped the requirements. Their interests conflict in one place: members want to see as much detail as possible about found items, while officers need some details kept back so that they can test a claim. FR-03 settles this by hiding the storage location and the proof detail from members.

{{table:stakeholders}}

## Functional requirements

{{ref:table:functional}} gives the functional requirements. Priorities use the MoSCoW scale. Only FR-05 is a "Should", because members can still search for themselves without match emails.

{{table:functional}}

## Non-functional requirements

A quality such as "fast" or "secure" cannot be tested until it has a measure. {{ref:table:non-functional}} therefore gives each non-functional requirement a measure and a target. Four of the five categories come from the product quality model in ISO/IEC 25010 [@iso25010]. The fifth, privacy, is a legal constraint from outside the product. NFR-03 uses the published accessibility criteria in WCAG 2.2 [@wcag22].

{{table:non-functional}}
