# Development process

The requirements are stable in outline but uncertain in detail. The office's need to record and return items is clear, while the way members prove ownership will probably change once officers have used it. A purely plan-driven process would fix those details too early. Sommerville describes incremental development as a way to reduce the cost of such changes and to get feedback on working software [@sommerville2016].

The project therefore uses incremental delivery, with the "Must" requirements first. The table below gives the order. Requirements and design are documented before each increment, because the claim process handles personal data and has to be reviewed before it is built.

| Increment | Delivers | Why in this order |
|---|---|---|
| 1 | Sign-in, recording and searching items | Useful to members on its own, and needed by everything else |
| 2 | Lost reports, claims, decisions and collection | Contains the main risk: judging ownership fairly |
| 3 | Match emails and automatic deletion | Depends on reports and claims already existing |
Table: Planned increments
