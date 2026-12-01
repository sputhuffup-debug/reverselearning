# Testing the course with beginners

The course is meant for someone with basic programming and no reverse-engineering experience. The only way to know it works is to watch such people use it. This page is the protocol for those tests, and the place to record what they find.

## Success criterion

> A beginner can independently analyze a small unfamiliar executable, explain what it does, identify its important decision points, and document the evidence supporting their conclusions.

In course terms: they pass the [Chapter 2](chapters/02-approaching-an-unknown-program.md) and [Chapter 9](chapters/09-capstone-solve-and-patch-ex3.md) checkpoints without outside help, and their notes say how they know each claim.

## Who to test with

Run each round with at least one person from each profile:

| Profile | Background | What they show you |
| --- | --- | --- |
| Beginner | Basic programming (any language), no C, no assembly | Whether Chapter 0 and the bridges in Chapters 3 to 6 are enough |
| Intermediate | Comfortable with C, new to reverse engineering | Whether the tool chapters (7 to 9) and the method (Chapter 2) carry them |
| Experienced programmer | Knows programming and computer architecture, has never used Ghidra | Where the course is slow or repeats what they know |

## How to run a session

1. Give them a fresh VM snapshot, the repo, and nothing else. They follow the course from [Chapter 0](chapters/00-a-c-refresher.md) (optional for the intermediate and experienced profiles) through Chapter 2's checkpoint; a longer round continues to Chapter 9's checkpoint.
2. Ask them to think aloud, and to keep their notes in the Note Atlas.
3. Don't help. When they are stuck for more than 10 minutes, note it, then give the smallest hint that unblocks them, and note the hint.
4. Afterwards, ask them to explain one conclusion and its evidence, without their notes.

## What to record

Copy this table once per tester.

| Item | Notes |
| --- | --- |
| Profile and date | |
| Where they got stuck (chapter, section, step), and for how long | |
| Concepts they had to reread | |
| Instructions they misunderstood (quote the text) | |
| Exercises that needed outside explanation, and the hint given | |
| Chapter 2 checkpoint: solved alone? time taken? | |
| Chapter 9 checkpoint: solved alone? time taken? | |
| Could they explain their conclusions, not only give an answer? | |
| Terms they asked about that are not in the [glossary](glossary.md) | |
| Time per chapter versus the chapter's estimate | |

## After a round

- Turn each finding into a change: a clearer sentence, a diagram, a new Practice item, a glossary term, a troubleshooting entry, or a corrected time estimate.
- Record what changed and why in the round's notes, and re-test the changed parts in the next round.
- Add the round to the log below.

## Log

| Round | Date | Testers (profiles) | Main findings | Changes made |
| --- | --- | --- | --- | --- |
| 1 | | | | |
