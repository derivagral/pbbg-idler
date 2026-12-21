# Play the region build

Follow the [local setup](../README.md). Create an account and name a character. The three names below belong to the current playable draft.

1. In The Hearthwild, try the copper seam. Check the possible finds on the node, then watch inventory and local renown change. Compare the stream's finds with the seam's.
2. Fight the Bramble rat. From full health it takes three attacks to earn the first combat drop. Rest, then resume gathering. Close the tab and return to see progress.
3. At 300 local renown, travel to The Drowned Fen. From zero this takes ten minutes of continuous gathering. Arrival starts you resting. Check that earlier inventory remains and the new gathering choices omit woodcutting.
4. Earn 600 renown in the Fen to open The Kilnworks. This takes twenty minutes of continuous gathering there. The workshops offer woodcutting again and no fishing. Return to a previously visited region to compare your local renown.
5. Toggle the optional 3D viewer. It displays activity and HP from the server. All regions currently share the same scenery and the same placeholder creature mesh. Closing it leaves play unchanged.

## Verification at `dbdfa0a`

`npm run check` passed TypeScript, 15 server tests, the production build and three Chromium scenarios. The automated browser suite covers the starting region. A separate Chromium check at 390 CSS pixels used an in-memory database and a test server clock to unlock and visit all three regions. It selected a map node in each and confirmed 4, 3 and 3 pins respectively. The SVG illustration was identical across the three visits.

The build reported an optional viewer chunk of about 278 kB gzip and an entry JavaScript chunk of about 81 kB gzip. These are individual build outputs. Additional chunks and assets affect actual transfer. The viewer is loaded on demand.

## Original single-tile captures

The following images are historical references from the first playable version. The current game has a region selector, per-node finds and item stacks.

[Original dashboard](demo.png) · [Mobile layout](mobile.png) · [Babylon diorama](viewer.png)
