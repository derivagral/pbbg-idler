# From a place to an art brief

## Study 01 · Can you recognize the crossing without its label?

Based on [the route sketch](ATLAS.md) and [its possible history](HISTORY.md). These are visual experiments. Keep the political explanation, names and dates open.

| Place | Read at thumbnail size | A closer look | Reusable pieces |
| --- | --- | --- | --- |
| Exchange | Branching paths around a sheltered clearing, soft green and ochre | An old stamped weight at a busy counter | Path fork, canopy cluster, counter |
| Crossing | A hard diagonal disappearing into blue-grey water | Evenly spaced posts continue beyond the dry road. One carries the mark from the weight. | Broken paving strip, post, reeds, waterline |
| Workshops | Stepped pale terraces against dark rock, a single orange accent | A die with the same mark sits by an unfinished load | Retaining wall, chimney, cart, stamp |

Try the same stamp on all three objects. It should invite a connection and leave the issuer unknown. If the scenes are only distinguishable by hue, change the dominant shapes first.

## First experiment

Use the existing starting map as a control. Make one alternate 2D study for the wet crossing using the same frame and UI. Keep labels and buttons in the interface so they can move, translate and remain keyboard accessible. The art should make sense with the UI hidden.

- Work in the current SVG view box of 740 × 300. Keep the key silhouette near the centre and check the narrow crop at 390 CSS pixels as well as desktop.
- Locate the shallows, channels and hummocks using local landmarks. Give each node its own anchor in the same coordinate system as the artwork. Check that the crop and hit targets still agree.
- Reuse one prop twice at different scales. Mark each file with source, usage rights and editable master location. Keep exported assets separate from references.
- Travel there and back. Check that node choices work without images or WebGL and that the old region leaves no pins behind. Try a second node of the same skill in a mockup to catch overlapping pins.
- Record elapsed time to first usable image, number of rejected variants, cleanup time, integration time and bytes loaded. Compare the second scene with the first before estimating the cost of a whole world.

## What an agent can reuse

| Approach | Typical effort after setup | Main source of rework |
| --- | --- | --- |
| SVG symbols and terrain layers | Low | Aligning anchors across crops and keeping a consistent line weight |
| Painted 2D scene | Low to place, variable to produce | Matching perspective, lighting and silhouettes across revisions |
| Static low-poly kit in Babylon | Moderate up front, low per arrangement | Getting units, pivots, materials, camera framing and mobile draw calls right |
| New animated creature | High per distinct body plan | Mesh cleanup, rigging, skin weights, clip timing and movement review |

A useful handoff includes the framing, scale, palette, a positive reference, what must remain legible, what can change, and a named fallback. Agents can check dimensions, missing IDs, file sizes and screenshots repeatedly. A human should choose the visual language and decide whether two pieces belong to the same world.

For a later 3D trial, rebuild the crossing with a small kit of static meshes. Start with a repeated post, a paving slab and a reed clump. Use local geometry or a small GLB with agreed scale and origin. Compare load time, frame time and memory on target hardware. Character animation can be evaluated separately once a particular action needs it.

## Current boundary

The [2D map](../apps/web/src/App.tsx) already separates interactive buttons from its SVG. The [Babylon viewer](../apps/web/src/viewer/StateViewer.tsx) receives character snapshots. Both currently use skill-based positioning and one set of scenery. A future client-side lookup can map region IDs to backdrops, node IDs to anchors, and enemy IDs to silhouettes or models. Keep the server responsible for availability and outcomes. An absent asset should only change what is drawn.
