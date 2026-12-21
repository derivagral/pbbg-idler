# Region and save contracts · v2

The [wire types](../packages/contracts/src/index.ts), [content definitions](../packages/contracts/src/content.ts) and [server engine](../apps/server/src/engine.ts) define the current build. [Worldbuilding notes](../creatives/README.md) can explore multiple alternatives without changing the runtime.

## HTTP

Use same-origin session cookies. POST bodies are JSON. Successful game responses are `Snapshot` objects with account, nullable character, server time, tick duration and catch-up information.

| Request | Body | Result |
| --- | --- | --- |
| POST `/api/auth/register` or `/api/auth/login` | `{username, password}` | New session and snapshot |
| POST `/api/auth/logout` | `{}` | Current session revoked, `{ok:true}` |
| GET `/api/state` | — | Reconciled snapshot |
| POST `/api/character` | `{name}` | One character in the starting region |
| POST `/api/activity` | `{"kind":"idle"}`, `{"kind":"gather","nodeId":"hw-seam"}` or `{"kind":"combat","enemyId":"bramble-rat"}` | Select one local activity |
| POST `/api/travel` | `{"regionId":"drowned-fen"}` | Enter an unlocked region |
| GET `/api/health` | — | `{ok:true}` |

The server validates IDs against the catalog and checks regional membership and renown. An unknown ID returns 400. A known but unavailable target or locked destination returns 409. Changing an activity or region settles elapsed ticks first, including when an otherwise valid request is refused for a regional restriction. Selecting the current activity or destination again preserves the tick boundary.

Passwords use salted scrypt. SQLite stores session token hashes. The browser receives an opaque HttpOnly SameSite=Strict cookie lasting seven days. Authentication routes limit repeated attempts. Foreign-origin writes are rejected.

## Regions, rewards and combat

- A region lists node and enemy IDs. A node determines the skill, item choices and weights. The chance for an entry is its weight divided by the table's total. A weight of 2 in a 70/25/2 table means 2 out of 97.
- Each successful gather and each kill increments local renown. Skill counters span regions. Inventory stacks use item IDs. The item's rarity label is independent of its drop weight.
- Changing regions sets the activity to idle and selects the destination's first enemy at full health. The arrival description appears on the first visit. The player's current HP carries over.
- Only a surviving enemy retaliates. Switching opponents resets enemy HP. Resting and returning to the same opponent in the same region preserves its wounds.
- The field notes retain 30 recent character messages. The [authored timeline](../creatives/HISTORY.md) lives outside the simulation.

## Time and saves

The server processes one activity every 2,000 ms. The background ticker and request handlers call the same reconciliation function. Elapsed full ticks above 43,200 are discarded, the most recent day is applied and the fractional remainder is retained. A real activity switch starts a fresh interval. SQLite transactions store character state, RNG state and the tick boundary together.

`loadState` treats unversioned blobs as v1, upgrades them in memory and rejects unknown future versions. V1 skill activities map to starting nodes. T1 maps to loot slot 1, T2–3 to slot 2 and T4–5 to slot 3. Starting renown is the sum of historical gathers and wins. A subsequent save writes v2.

**Content editing risk.** The current v1 upgrade reads live loot order and the first starting enemy. Reordering those lists can change what the same legacy save becomes. Preserve old identifiers and ordering until the upgrade has explicit historical mappings and a reorder regression test. Existing v2 saves also refer to region, node, enemy and item IDs. A display-name edit needs no save rewrite.

## Rendering

React requests state about a second after each completed poll and pauses polling in hidden tabs. The optional Babylon component consumes a character snapshot. It makes no simulation requests. Both views currently reuse one environment and position gathering markers by skill. Multiple nodes of the same skill in one region would share an anchor. See the [first art experiment](../creatives/ART.md) for a proposed alternative.

For tests, `buildApp` accepts a database path, a server-side clock, ticker and static-serving switches, and proxy configuration. The HTTP API accepts no client clock, reward, HP or inventory overrides.
