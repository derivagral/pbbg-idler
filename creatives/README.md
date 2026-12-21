# Worldbuilding notebook

Start with a relationship worth exploring. Who depends on a route, a resource or a custom? What would be left if it disappeared?

This folder is the handoff between a worldbuilding conversation and the game. A short excerpt or summary is enough. Leave the full conversation wherever you write it. This repository is public, so include only material you want to share.

| When you want to… | Open |
| --- | --- |
| Capture a question, contradiction or alternate version | [Journal](JOURNAL.md) |
| Draw the physical and social connections, even before naming places | [Atlas](ATLAS.md) |
| Order events in fictional time and trace consequences | [History](HISTORY.md) |
| Check what the author has settled | [Canon](CANON.md) |
| Turn a relationship into a biome, motif or playable clue | [Art and content brief](ART.md) |

## From conversation to game

1. Append a journal entry in the order ideas arrive. Keep the source, the interesting tension and the alternatives. Reuse a short reference such as `J01` across files.
2. Sketch only the affected parts of the atlas or history. Unknown distances, missing dates and incompatible accounts are fine. A town can move on the sketch without changing its role.
3. When the author settles a fact, record the smallest agreed statement in Canon, with its source. Keep surrounding speculation in the journal. For a revision, link the old and new decisions so the consequences can be traced.
4. Try one visible consequence in a brief. A working name, a mockup or even a shipped prototype can still be provisional. Changing the game is a separate implementation step.

The [content catalog](../packages/contracts/src/content.ts) describes what players encounter in this build. Treat its draft names, numbers and implied history as examples. Keep existing save IDs stable when experimenting with display names. These Markdown files are never loaded by the game.

## A prompt for the next conversation

> Summarize only what changed in this session. Give me one journal entry with a short reference, the premise in my words, what I explicitly decided, live alternatives, and one question for next time. Suggest changes to geography, social relationships and the order of historical events only where the conversation supports them. Mark your own inferences. Suggest one visual trace a player could notice. Leave unknowns open and avoid inventing proper names. If nothing was settled, say so.

For a new conversation, bring the relevant journal entry, the canon page and just the linked portion of the atlas or history. That keeps alternatives available without turning a long chat into the project specification.
