# Design

## Architecture

{{ref:diagram:architecture}} shows a layered architecture. Layers were chosen for two reasons. The claim rules are expected to change, and keeping them in one module limits what each change touches. Access control also sits in front of every function, which supports NFR-02. The cost is an extra step for each request. With a target of two seconds, that cost is acceptable.

{{diagram:architecture}}

A set of separate services was considered and rejected. It would let matching grow independently, but one campus does not produce enough items to need that, and it would add network failures to a small system. {{ref:table:components}} lists what each component is responsible for.

{{table:components}}

## Classes

{{ref:diagram:class}} separates the things the system stores from the services that act on them. A claim cannot exist without its item, so the relationship is a composition. `ClaimService` coordinates a claim, but the rule about whether an item is free stays inside `FoundItem`, next to the data it protects.

{{diagram:class}}

## Data

{{ref:diagram:er}} shows the database. An item can have many claims over time, because a rejected claim is kept as a record, so claims have their own table. The `claim` table refers to `user_account` twice: once for the claimant and once for the officer who decided.

{{diagram:er}}

{{ref:table:data-dictionary}} defines every column. The `closed_at`, `decided_at` and `collected_at` columns give the deletion job the dates it needs to meet NFR-05.

{{table:data-dictionary}}
