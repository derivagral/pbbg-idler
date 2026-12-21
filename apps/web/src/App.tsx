import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ENEMIES,
  ITEMS,
  NODES,
  REGIONS,
  REGION_LIST,
  GAME,
  PLAYER_BASE,
  SKILL_INFO,
  START_REGION,
  TICK_MS,
  TIERS,
  isRegionUnlocked,
  type Activity,
  type RegionDef,
  type Character,
  type Skill,
  type Snapshot,
} from "@idler/contracts";
const StateViewer = lazy(() => import("./viewer/StateViewer"));
const colors: Record<Skill, string> = {
  woodcutting: "#adbf8d",
  mining: "#c8b695",
  fishing: "#89b5b7",
  foraging: "#b6a4c9",
};

function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    woodcutting: (
      <>
        <path d="m12 3-6 8h3l-5 7h6v4h4v-4h6l-5-7h3z" />
      </>
    ),
    mining: (
      <>
        <path d="m4 8 6-4 8 1 3 6-6-2-3 3-4-2z" />
        <path d="m13 10-8 12" />
      </>
    ),
    fishing: (
      <>
        <path d="M3 12c6-8 12-8 16 0-4 8-10 8-16 0Zm16 0 4-4v8z" />
        <circle cx="8" cy="11" r="1" />
      </>
    ),
    foraging: (
      <>
        <path d="M6 19C2 8 8 2 20 3c1 12-5 18-14 16Z" />
        <path d="m5 21 11-12M9 16v-5m4 1h5" />
      </>
    ),
    combat: (
      <>
        <path d="m5 3 14 14m-3-14L3 16m15-1 4 4-3 3-4-4M2 18l4 4m12-19h3v3" />
      </>
    ),
    rest: (
      <>
        <path d="M19 15A8 8 0 0 1 9 4a8 8 0 1 0 10 11Z" />
      </>
    ),
    bag: (
      <>
        <path d="m9 3 2 4h3l2-4Zm2 4C0 18 4 22 12 22s12-4 2-15M5 17h14" />
      </>
    ),
    leaf: (
      <>
        <path d="M4 20 17 7M4 16C2 4 11 3 21 3c0 11-4 19-17 13Z" />
      </>
    ),
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    cube: (
      <>
        <path d="m12 2 9 5v10l-9 5-9-5V7zm0 10 9-5M3 7l9 5v10" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.leaf}
    </svg>
  );
}
function WorldArt({ region }: { region: RegionDef }) {
  const trees = [
    [50, 64, 1.3],
    [90, 43, 0.9],
    [130, 75, 1.2],
    [173, 43, 0.8],
    [223, 64, 1.1],
    [265, 40, 0.8],
    [307, 68, 0.7],
    [72, 109, 0.8],
    [117, 129, 1],
    [40, 157, 1.2],
    [85, 196, 0.9],
    [146, 222, 1.3],
    [196, 248, 0.9],
    [237, 219, 0.8],
    [294, 255, 1.2],
    [346, 232, 0.8],
    [393, 250, 1.1],
    [468, 218, 0.9],
    [513, 252, 1.2],
    [566, 229, 0.9],
    [608, 249, 1.3],
    [651, 215, 0.7],
    [683, 237, 1],
    [689, 77, 1.3],
    [642, 53, 1],
    [591, 78, 0.8],
    [542, 48, 1],
    [495, 67, 0.9],
    [450, 43, 1.2],
  ];
  return (
    <svg
      className="world-art"
      viewBox="0 0 740 300"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={`A map of ${region.name}: ${region.nodes.map((id) => NODES[id].name.toLowerCase()).join(", ")}`}
    >
      <defs>
        <linearGradient id="land" x2="1" y2="1">
          <stop stopColor="#2d4438" />
          <stop offset="1" stopColor="#42533c" />
        </linearGradient>
        <linearGradient id="water" x2="1" y2="1">
          <stop stopColor="#638e8e" />
          <stop offset="1" stopColor="#355e63" />
        </linearGradient>
        <pattern
          id="grain"
          width="27"
          height="25"
          patternUnits="userSpaceOnUse"
        >
          <path d="m4 6 2 3m13 9 2-4" stroke="#bbc89d" opacity=".1" />
        </pattern>
      </defs>
      <path fill="url(#land)" d="M0 0h740v300H0z" />
      <path fill="url(#grain)" d="M0 0h740v300H0z" />
      <path
        fill="#1a302c"
        opacity=".5"
        d="m0 80 100-55 151 9 113 35 157-50 219 39V0H0ZM0 258l193-27 181 34 151-28 215 19v44H0Z"
      />
      <path
        d="M389-30c-41 59 8 91 21 119s-4 65 22 92 3 62-18 125"
        fill="none"
        stroke="#738b6a"
        strokeWidth="41"
        opacity=".35"
      />
      <path
        d="M389-30c-41 59 8 91 21 119s-4 65 22 92 3 62-18 125"
        fill="none"
        stroke="url(#water)"
        strokeWidth="30"
      />
      <g stroke="#aed0c6" opacity=".3" fill="none">
        <path d="m391 78 17 3m7 90 23 1m-18 85 14 1m-43-224 10 2m12 177 20 2" />
      </g>
      <path
        d="M-20 209c126-40 180-90 247-84s88 75 155 65 122-70 178-80 143 28 200 16"
        fill="none"
        stroke="#c3ac78"
        strokeWidth="12"
        opacity=".35"
        strokeDasharray="1 2"
      />
      <path
        d="m399 177 48-6 4 19-48 6Z"
        fill="#a18c61"
        stroke="#263a32"
        strokeWidth="3"
      />
      <path
        d="m410 176 3 17m7-18 3 17m7-18 3 17m7-18 3 17"
        stroke="#645b41"
        strokeWidth="2"
      />
      {trees.map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x},${y}) scale(${s})`}>
          <ellipse cy="25" rx="17" ry="6" fill="#162e25" opacity=".45" />
          <path d="M-2 12h4v17h-4" fill="#847955" />
          <path
            d="m0-23-17 30h7l-12 14h44L10 7h7Z"
            fill={i % 3 === 0 ? "#223e31" : i % 3 === 1 ? "#36543b" : "#496346"}
          />
          <path d="M0-23v44h22L10 7h7Z" fill="#152f28" opacity=".26" />
        </g>
      ))}
      <g transform="translate(565,105)">
        <ellipse rx="42" ry="24" fill="#20322e" opacity=".6" />
        <path d="m-39 9 7-31 19-14L7-25 21-8 32 1 23 16h-55Z" fill="#7e8371" />
        <path
          d="m-13-36 4 27-23-13m23 13L7-25l14 17M-9-9 23 16"
          fill="none"
          stroke="#a5a58c"
          strokeWidth="2"
          opacity=".5"
        />
        <path d="M-12 14V0C-12-13 9-13 9 0v14" fill="#1a2a27" />
        <path
          d="m-18-1 6-14 18 1 9 13"
          stroke="#bea577"
          strokeWidth="3"
          fill="none"
        />
      </g>
      <g transform="translate(318,164)">
        <ellipse cy="24" rx="30" ry="8" fill="#223a2e" opacity=".5" />
        <path d="m-25 21 25-43 25 43Z" fill="#d1b67d" />
        <path d="m0-22 4 43h21Z" fill="#95875c" />
        <path d="m-9 21 9-24 9 24" fill="#3c4533" />
        <path
          d="m-29 21 29-47 29 47"
          stroke="#dbc38d"
          fill="none"
          strokeWidth="2"
        />
      </g>
      <g fill="#a7b47b">
        {[
          [512, 184],
          [533, 174],
          [552, 197],
          [568, 178],
          [502, 205],
          [589, 199],
        ].map(([x, y], i) => (
          <g key={i} transform={`translate(${x},${y})`}>
            <path
              d="M0 8V-4m0 5c-12-9-11 5 0 5M0 2C9-9 14 3 0 7"
              stroke="#9cbd84"
              fill="#819b67"
            />
            <circle cy="-5" r="3" fill="#c6b6c9" />
          </g>
        ))}
      </g>
      <g transform="translate(310,201)">
        <ellipse rx="7" ry="3" fill="#182d27" />
        <path d="M-2-14h4L5-2H-5Z" fill="#d9b984" />
        <circle cy="-18" r="4" fill="#e3c7a0" />
      </g>
      <g transform="translate(223,169)" fill="#8e7f67">
        <ellipse rx="9" ry="5" />
        <circle cx="8" cy="-2" r="4" />
        <path
          d="M-7 1q-15-15-18-2"
          fill="none"
          stroke="#9d8c76"
          strokeWidth="2"
        />
      </g>
    </svg>
  );
}
function activityName(activity: Activity) {
  return activity.kind === "gather"
    ? NODES[activity.nodeId].name
    : activity.kind === "combat"
      ? `Fighting: ${ENEMIES[activity.enemyId].name}`
      : "Resting";
}
const tierLabel = (tier: number) =>
  TIERS.find((entry) => entry.tier === tier)?.label ?? "";
const percent = (weight: number, table: readonly { weight: number }[]) =>
  Math.round((weight / table.reduce((sum, e) => sum + e.weight, 0)) * 100);
/** Map pins reuse the slice's four positions, keyed by the node's skill. */
const PIN_CLASS: Record<Skill, string> = {
  woodcutting: "node-wood",
  mining: "node-mine",
  fishing: "node-fish",
  foraging: "node-herb",
};
class ViewerBoundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p className="viewer-message" role="status">
        The 3D viewer is unavailable. Your activity continues normally.
      </p>
    ) : (
      this.props.children
    );
  }
}

export default function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [authMode, setAuthMode] = useState<"register" | "login">("register"),
    [viewer, setViewer] = useState(false),
    [notice, setNotice] = useState("");
  const requestId = useRef(0),
    busyRef = useRef(false),
    mounted = useRef(true);
  const accept = (next: Snapshot) => {
    setSnapshot(next);
    if (next.catchup.capped)
      setNotice(
        "Welcome back. Your last 24 hours of idle progress have been collected.",
      );
    else if (next.catchup.ticks > 5)
      setNotice(
        `Welcome back. ${next.catchup.ticks.toLocaleString()} idle ticks have been collected.`,
      );
  };
  useEffect(() => {
    mounted.current = true;
    let controller: AbortController | null = null;
    const poll = async () => {
      if (busyRef.current) return;
      const id = ++requestId.current;
      controller = new AbortController();
      try {
        const response = await fetch("/api/state", {
          credentials: "same-origin",
          signal: controller.signal,
        });
        if (!mounted.current || id !== requestId.current) return;
        if (response.status === 401) {
          setSnapshot(null);
          return;
        }
        const data = await response.json();
        if (!response.ok)
          throw Error(data.error || "Could not reach the world.");
        accept(data);
        setError("");
      } catch (e) {
        if (
          mounted.current &&
          id === requestId.current &&
          (e as Error).name !== "AbortError"
        )
          setError("Connection interrupted. Reconnecting to your world…");
      } finally {
        if (mounted.current) setLoading(false);
      }
    };
    // Chain polls instead of a fixed interval: a slow response is never
    // superseded by the next request, and hidden tabs stop polling.
    let timer: ReturnType<typeof setTimeout> | undefined;
    let inFlight = false;
    const schedule = () => {
      clearTimeout(timer);
      if (mounted.current && !document.hidden)
        timer = setTimeout(() => void loop(), 1000);
    };
    const loop = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        await poll();
      } finally {
        inFlight = false;
      }
      schedule();
    };
    const onVisibility = () => {
      if (document.hidden) clearTimeout(timer);
      else void loop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    void loop();
    return () => {
      mounted.current = false;
      controller?.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  const mutate = async (path: string, body?: unknown) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const id = ++requestId.current;
    try {
      const response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error || "The request could not be completed.");
      if (id === requestId.current) {
        if (path.endsWith("logout")) {
          setSnapshot(null);
          setViewer(false);
          setNotice("");
          setAuthMode("login");
        } else accept(data);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const act = (activity: Activity) => void mutate("/api/activity", activity);
  const travelTo = (regionId: string) => void mutate("/api/travel", { regionId });
  const character = snapshot?.character;
  const region = REGIONS[character?.regionId ?? START_REGION];
  const tickSeconds = (snapshot?.tickMs ?? TICK_MS) / 1000;
  useEffect(() => {
    document.title = `${region.name} · ${GAME.name}`;
  }, [region.name]);
  const regionIndex = REGION_LIST.indexOf(region);
  const totalItems =
    character?.inventory.reduce((sum, item) => sum + item.quantity, 0) || 0;
  if (loading)
    return (
      <main className="loading-screen">
        <Icon name="leaf" size={42} />
        <p>Finding your place in the wild…</p>
      </main>
    );
  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label={`${GAME.name} home`}>
          <span className="brand-mark">
            <Icon name="leaf" size={25} />
          </span>
          <span>
            {GAME.name.toUpperCase()}
            <small>{GAME.tagline.toUpperCase()}</small>
          </span>
        </a>
        <div className="header-right">
          <span className="world-status">
            <i /> World online{" "}
            <span className="muted">/ {TICK_MS / 1000}s ticks</span>
          </span>
          {snapshot && (
            <button
              className="text-button"
              onClick={() => void mutate("/api/auth/logout")}
              disabled={busy}
            >
              Log out <Icon name="arrow" size={14} />
            </button>
          )}
        </div>
      </header>
      {error && (
        <div className="global-message error" role="alert">
          {error}
        </div>
      )}
      {!snapshot ? (
        <main className="welcome">
          <section className="welcome-story">
            <p className="eyebrow">A QUIETER KIND OF ADVENTURE</p>
            <h1>
              Make a little
              <br />
              headway.
            </h1>
            <p className="welcome-copy">
              An old grove. A patient river. A world that keeps
              <br className="desktop-break" /> turning, even when you step away.
            </p>
            <div className="welcome-map">
              <WorldArt region={region} />
              <span className="map-coordinate">
                {region.name.toUpperCase()} · 00, 00
              </span>
            </div>
            <div className="welcome-features">
              <span>
                <Icon name="woodcutting" size={18} /> {REGION_LIST.length} regions to
                work
              </span>
              <span>
                <Icon name="combat" size={18} /> Idle combat
              </span>
              <span>
                <Icon name="rest" size={18} /> Persistent progress
              </span>
            </div>
          </section>
          <section className="entry-panel">
            <span className="section-number">YOUR STORY STARTS HERE</span>
            <h2>A place by the fire.</h2>
            <p className="subtle">
              Create an account or return to your character.
            </p>
            <div
              className="auth-tabs"
              role="tablist"
              aria-label="Account access"
            >
              <button
                role="tab"
                aria-selected={authMode === "register"}
                onClick={() => {
                  setAuthMode("register");
                  setError("");
                }}
              >
                Create account
              </button>
              <button
                role="tab"
                aria-selected={authMode === "login"}
                onClick={() => {
                  setAuthMode("login");
                  setError("");
                }}
              >
                Log in
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void mutate(`/api/auth/${authMode}`, {
                  username: data.get("username"),
                  password: data.get("password"),
                });
              }}
            >
              <label>
                Username
                <input
                  name="username"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={24}
                  pattern="[A-Za-z0-9_]+"
                  placeholder="Your account name"
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={
                    authMode === "register"
                      ? "new-password"
                      : "current-password"
                  }
                  required
                  minLength={8}
                  maxLength={128}
                  placeholder="At least 8 characters"
                />
              </label>
              <button className="primary-button" disabled={busy}>
                {busy
                  ? "Opening the gate…"
                  : authMode === "register"
                    ? "Create account & enter"
                    : "Log in"}
                <Icon name="arrow" size={18} />
              </button>
            </form>
            <p className="entry-note">
              <Icon name="leaf" size={16} /> Your progress lives here. Come and
              go as you like.
            </p>
          </section>
        </main>
      ) : !character ? (
        <main className="character-entry">
          <section className="entry-panel">
            <p className="eyebrow">WELCOME, {snapshot.account.username}</p>
            <h1>
              Who walks
              <br />
              {region.name.replace(/^The /, "the ")}?
            </h1>
            <p className="subtle">
              One character. One quiet corner of the world.
              <br />
              Choose a name and settle in.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void mutate("/api/character", {
                  name: new FormData(e.currentTarget).get("name"),
                });
              }}
            >
              <label>
                Character name
                <input
                  autoFocus
                  name="name"
                  required
                  minLength={2}
                  maxLength={24}
                  pattern="[A-Za-z0-9 '\-]+"
                  placeholder="A name for the trail"
                />
              </label>
              <button disabled={busy} className="primary-button">
                Enter {region.name.replace(/^The /, "the ")}
                <Icon name="arrow" size={18} />
              </button>
            </form>
          </section>
          <div className="character-map">
            <WorldArt region={region} />
            <span className="map-coordinate">
              YOUR FIRST AND ONLY TILE · 00, 00
            </span>
          </div>
        </main>
      ) : (
        <main className="game-layout">
          <aside className="character-sidebar">
            <div className="character-badge">
              <Icon name="leaf" size={30} />
            </div>
            <p className="eyebrow">THE WANDERER</p>
            <h2>{character.name}</h2>
            <p className="account-name">@{snapshot.account.username}</p>
            <div className="sidebar-divider" />
            <p className="mini-label">CURRENT ACTIVITY</p>
            <div className="current-activity">
              <Icon
                name={
                  character.activity.kind === "gather"
                    ? NODES[character.activity.nodeId].skill
                    : character.activity.kind === "combat"
                      ? "combat"
                      : "rest"
                }
              />
              <span>
                {activityName(character.activity)}
                <small>
                  {character.activity.kind === "idle"
                    ? "Taking a moment."
                    : `Working every ${tickSeconds} seconds`}
                </small>
              </span>
            </div>
            <div className="health-label">
              <span>Health</span>
              <strong>
                {character.hp} / {character.maxHp}
              </strong>
            </div>
            <progress
              aria-label="Character health"
              max={character.maxHp}
              value={character.hp}
            />
            <p className="health-note">
              Rest to recover {PLAYER_BASE.restHeal} HP per tick.
            </p>
            <button
              className={`rest-button ${character.activity.kind === "idle" ? "selected" : ""}`}
              onClick={() => act({ kind: "idle" })}
              disabled={busy || character.activity.kind === "idle"}
            >
              <Icon name="rest" size={17} /> Rest
              {character.activity.kind === "idle" && (
                <span className="active-dot" />
              )}
            </button>
            <div className="sidebar-bottom">
              <div>
                <span>Ticks lived</span>
                <strong data-testid="tick-count">
                  {character.ticks.toLocaleString()}
                </strong>
              </div>
              <div>
                <span>Items gathered</span>
                <strong>{totalItems.toLocaleString()}</strong>
              </div>
              <p>
                <i /> Progress saved on the server.
                <br />
                Keeps going while you're away.
              </p>
            </div>
          </aside>
          <div className="main-column">
            <div className="world-title">
              <div>
                <p className="eyebrow">
                  REGION {String(regionIndex + 1).padStart(2, "0")}{" "}
                  <span className="title-dot">·</span> LEVELS{" "}
                  {region.levelBand[0]}–{region.levelBand[1]}
                </p>
                <h1>
                  {region.name}
                  <span className="title-leaf">
                    <Icon name="leaf" size={27} />
                  </span>
                </h1>
                <p>{region.description}</p>
              </div>
              <span className="coordinate-badge">
                ⌖ {(character.renown[region.id] ?? 0).toLocaleString()} renown
              </span>
            </div>
            <nav className="region-strip" aria-label="Regions">
              {REGION_LIST.map((entry) => {
                const here = entry.id === region.id;
                const open = isRegionUnlocked(character.renown, entry.id);
                const unlock = entry.unlock;
                return (
                  <button
                    key={entry.id}
                    className={`region-chip ${here ? "is-here" : ""}`}
                    aria-label={`Travel to ${entry.name}`}
                    aria-current={here ? "location" : undefined}
                    disabled={busy || here || !open}
                    onClick={() => travelTo(entry.id)}
                  >
                    <strong>{entry.name}</strong>
                    <small>
                      {here
                        ? "You are here"
                        : open
                          ? `Levels ${entry.levelBand[0]}–${entry.levelBand[1]}`
                          : `Needs ${unlock!.renown} renown in ${REGIONS[unlock!.regionId].name} (${character.renown[unlock!.regionId] ?? 0})`}
                    </small>
                  </button>
                );
              })}
            </nav>
            {notice && (
              <div className="catchup-notice" role="status">
                {notice}
                <button
                  aria-label="Dismiss progress summary"
                  onClick={() => setNotice("")}
                >
                  ×
                </button>
              </div>
            )}
            <section className="map-panel" aria-label={`${region.name} map`}>
              <WorldArt region={region} />
              <div className="map-topline">
                <span>
                  <i /> {region.name.toUpperCase()}
                </span>
                <span>
                  {region.nodes.length} NODES · {region.enemies.length} THREATS
                </span>
              </div>
              {region.nodes.map((nodeId) => {
                const node = NODES[nodeId];
                const active =
                  character.activity.kind === "gather" &&
                  character.activity.nodeId === nodeId;
                return (
                  <button
                    key={nodeId}
                    className={`map-node ${PIN_CLASS[node.skill]} ${active ? "node-active" : ""}`}
                    aria-label={`Select ${node.name} on map`}
                    onClick={() => act({ kind: "gather", nodeId })}
                    disabled={busy}
                  >
                    <Icon name={node.skill} size={18} />
                  </button>
                );
              })}
              <span className="map-player">
                {character.name}
                <span>YOU ARE HERE</span>
              </span>
              <div className="map-caption">
                <span>Time moves. Your work continues.</span>
                <button
                  className="viewer-button"
                  aria-expanded={viewer}
                  onClick={() => setViewer((v) => !v)}
                >
                  <Icon name="cube" size={15} />
                  {viewer ? "Close 3D viewer" : "Open 3D viewer"}
                </button>
              </div>
            </section>
            {viewer && (
              <section
                className="viewer-panel"
                aria-label="Optional 3D state viewer"
              >
                <div className="viewer-heading">
                  <span className="mini-label">A WINDOW INTO THE WORLD</span>
                  <span>Read-only state viewer</span>
                </div>
                <ViewerBoundary>
                  <Suspense
                    fallback={
                      <p className="viewer-message">Opening the 3D viewer…</p>
                    }
                  >
                    <StateViewer character={character} />
                  </Suspense>
                </ViewerBoundary>
              </section>
            )}
            <section className="gathering-section">
              <div className="section-heading">
                <h2>Put down roots.</h2>
                <span>CHOOSE AN ACTIVITY</span>
              </div>
              <div className="skill-grid">
                {region.nodes.map((nodeId, index) => {
                  const node = NODES[nodeId];
                  const skill = node.skill;
                  const active =
                    character.activity.kind === "gather" &&
                    character.activity.nodeId === nodeId;
                  return (
                    <article
                      className={`skill-card ${active ? "is-active" : ""}`}
                      key={nodeId}
                      style={
                        {
                          "--skill-color": colors[skill],
                        } as React.CSSProperties
                      }
                    >
                      <div className="skill-card-top">
                        <span className="skill-icon">
                          <Icon name={skill} size={25} />
                        </span>
                        <span className="skill-number">
                          {SKILL_INFO[skill].name.toUpperCase()} · 0{index + 1}
                        </span>
                      </div>
                      <h3>{node.name}</h3>
                      <p>{node.description}</p>
                      <ul className="loot-list" aria-label={`${node.name} finds`}>
                        {node.loot.map((entry) => {
                          const item = ITEMS[entry.itemId];
                          return (
                            <li key={entry.itemId} title={item.flavor}>
                              <span className={`tier tier-${item.tier}`}>
                                {item.tier}
                              </span>
                              {item.name}
                              <small>
                                {percent(entry.weight, node.loot)}% ×
                                {entry.quantity}
                              </small>
                            </li>
                          );
                        })}
                      </ul>
                      <div className="skill-stat">
                        <span>
                          {character.skills[skill].actions.toLocaleString()}{" "}
                          {SKILL_INFO[skill].name.toLowerCase()} actions
                        </span>
                      </div>
                      <button
                        aria-label={`Gather ${SKILL_INFO[skill].resource}`}
                        className="skill-button"
                        disabled={busy || active}
                        onClick={() => act({ kind: "gather", nodeId })}
                      >
                        {active ? (
                          <>
                            <span className="active-dot" /> Working here
                          </>
                        ) : (
                          <>
                            Gather {SKILL_INFO[skill].resource}
                            <Icon name="arrow" size={16} />
                          </>
                        )}
                      </button>
                    </article>
                  );
                })}
              </div>
              <p className="gathering-footnote">
                One activity at a time. Each tick rolls once on that place's
                own finds, and work here earns renown in {region.name}.
              </p>
            </section>
            <section
              className={`combat-panel ${character.activity.kind === "combat" ? "combat-active" : ""}`}
              aria-labelledby="combat-heading"
            >
              <div className="combat-icon">
                <Icon name="combat" size={28} />
              </div>
              <div className="combat-description">
                <p className="mini-label">THREATS NEARBY</p>
                <h2 id="combat-heading">Trouble in {region.name}.</h2>
                <p>
                  1v1 auto-combat · you hit for {PLAYER_BASE.attack} · {character.combat.wins}{" "}
                  wins · {character.combat.defeats} defeats
                </p>
                <div className="enemy-health">
                  <span>{ENEMIES[character.combat.enemyId].name}</span>
                  <progress
                    aria-label={`${ENEMIES[character.combat.enemyId].name} health`}
                    max={character.combat.enemyMaxHp}
                    value={character.combat.enemyHp}
                  />
                  <span>
                    {character.combat.enemyHp}/{character.combat.enemyMaxHp} HP
                  </span>
                </div>
              </div>
              <ul className="enemy-list">
                {region.enemies.map((enemyId) => {
                  const enemy = ENEMIES[enemyId];
                  const active =
                    character.activity.kind === "combat" &&
                    character.activity.enemyId === enemyId;
                  return (
                    <li key={enemyId} className="combat-controls">
                      <span>
                        <strong>{enemy.name}</strong>
                        <span>
                          Lv {enemy.level} · {enemy.maxHp} HP / {enemy.attack}{" "}
                          atk
                        </span>
                        <small>
                          {enemy.description} Drops{" "}
                          {enemy.drops
                            .map((d) => ITEMS[d.itemId].name.toLowerCase())
                            .join(", ")}
                          .
                        </small>
                      </span>
                      <button
                        onClick={() => act({ kind: "combat", enemyId })}
                        disabled={busy || active}
                        aria-label={`Fight ${enemy.name}`}
                      >
                        {active ? (
                          <>
                            <span className="active-dot" /> Fighting
                          </>
                        ) : (
                          <>
                            Fight <Icon name="arrow" size={16} />
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <footer className="world-footer">
              <span>{region.name.toUpperCase()} · VERTICAL SLICE 01</span>
              <span>Gather. Fight. Rest. Return.</span>
            </footer>
          </div>
          <aside className="journal-sidebar">
            <section
              className="inventory-panel"
              aria-labelledby="inventory-heading"
            >
              <div className="section-heading">
                <h2 id="inventory-heading">
                  <Icon name="bag" size={19} /> Inventory
                </h2>
                <span>{totalItems.toLocaleString()} ITEMS</span>
              </div>
              <p className="inventory-intro">
                Small finds, steadily collected.
              </p>
              <div className="tier-legend">
                <span>RARITY</span>
                <div>
                  {TIERS.map((tier) => (
                    <span
                      key={tier.tier}
                      title={tier.label}
                      className={`tier tier-${tier.tier}`}
                    >
                      {tier.tier}
                    </span>
                  ))}
                </div>
              </div>
              {character.inventory.length === 0 && (
                <p className="inventory-intro">Nothing yet. Pick a place to work.</p>
              )}
              {REGION_LIST.map((home) => {
                const stacks = character.inventory.filter(
                  (stack) => ITEMS[stack.itemId].regionId === home.id,
                );
                return stacks.length === 0 ? null : (
                  <div className="inventory-group" key={home.id}>
                    <p className="mini-label">{home.name.toUpperCase()}</p>
                    {stacks.map((stack) => {
                      const item = ITEMS[stack.itemId];
                      return (
                        <div
                          className="inventory-row"
                          key={stack.itemId}
                          title={item.flavor}
                        >
                          <span className="inventory-resource">
                            <span className={`tier tier-${item.tier}`}>
                              {item.tier}
                            </span>
                            {item.name}
                          </span>
                          <span
                            className="inventory-quantity has-items"
                            aria-label={`${item.name}: ${stack.quantity}`}
                          >
                            {stack.quantity.toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </section>
            <section
              className="journal-panel"
              aria-labelledby="journal-heading"
            >
              <div className="section-heading">
                <h2 id="journal-heading">Field notes</h2>
                <span>LIVE JOURNAL</span>
              </div>
              <p className="inventory-intro">The little things add up.</p>
              <ol className="event-list">
                {[...character.events].reverse().map((event) => (
                  <li key={event.id}>
                    <span className={`event-dot event-${event.kind}`} />
                    <div>
                      <p>{event.text}</p>
                      <time dateTime={new Date(event.at).toISOString()}>
                        {new Date(event.at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </time>
                    </div>
                  </li>
                ))}
              </ol>
              {!character.events.length && (
                <p className="empty-journal">
                  A fresh page.
                  <br />
                  Choose an activity to begin your story.
                </p>
              )}
            </section>
            <p className="offline-note">
              <Icon name="rest" size={17} />
              <span>
                Step away anytime.
                <br />
                Up to 24 hours of idle progress waits for you.
              </span>
            </p>
          </aside>
        </main>
      )}
    </div>
  );
}
