# AURA One — Interactive 3D Product Configurator

A real-time WebGL product configurator: load a glTF product, swap colours and
materials per surface, move the camera between animated view presets, and aim
the key light by hand — all without a single React re-render of the scene graph.

**Stack:** React 19 · TypeScript · Vite · `@react-three/fiber` · `@react-three/drei`
· `postprocessing` · zustand + zundo · Tailwind CSS v4

**Live:** https://product-configurator-joshuwa1.vercel.app
**Source:** https://github.com/poliku0902/product-configurator

```bash
npm install
npm run asset      # regenerates public/models/aura-one.glb (self-authored, CC0)
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build
npm run verify     # browser verification suite (needs a server on :4173)
```

The deployed build is the static `dist/` output. `npm run verify` passes 30/30
against `localhost`, the published preview, and the Vercel production URL.

### Deployment notes

Two things worth knowing about the Vercel project:

- **Deployment Protection must stay off.** Vercel turns on *Vercel
  Authentication* by default for new projects, which gates every request —
  including static assets — behind a Vercel login. The build goes green and the
  site looks fine to you while being invisible to everyone else. Check with
  `curl -s -D - -o /dev/null <url> | grep -i location`; a `302` to
  `vercel.com/sso-api` means it's gated.
- **Use the production alias, not the deployment URL.** The alias
  (`product-configurator-joshuwa1.vercel.app`) always points at the latest
  production deploy. The per-deployment hostname contains a build hash and is
  frozen to that build.

Cache headers from `vercel.json`, confirmed live: hashed files under `/assets/`
are `max-age=31536000, immutable`; `aura-one.glb` is `max-age=604800`; HTML is
`max-age=0, must-revalidate`; `nosniff` and a referrer policy are applied to
everything.

---

## The interesting problem

React re-renders a tree of components. The GPU wants imperative mutation of
long-lived objects. Those two models don't compose, and a product configurator
is where the seam shows.

The naive version puts the selected colour in component state, passes it down,
and lets React re-render the scene. That works until someone drags a colour
picker: 60 state updates a second, 60 re-renders of the whole scene subtree,
60 reconciliations, to change three floats on a material.

So this project is built around a single rule: **a colour change mutates a
material and does not re-render anything.** The state layer holds plain
serialisable data and never sees a `THREE` object; the render layer owns GPU
resources and never reads React state directly. Between them sits a subscription.

---

## Architecture

Three tiers, one hard boundary.

```
┌─ React / UI layer ─────────────────────────────┐
│  ControlPanel · ViewTabs · LightingPanel · Share │
└──────────────────────┬─────────────────────────┘
                       │ reads + writes (zustand)
┌──────────────────────▼─────────────────────────┐
│  Config state layer — serialisable, no THREE   │
│  useConfiguratorStore · selectors · URL sync   │
└──────────────────────┬─────────────────────────┘
                       │ subscribe() — imperative
┌──────────────────────▼─────────────────────────┐
│  R3F render layer — owns GPU objects           │
│  Scene · Lights · ProductModel · CameraRig     │
└────────────────────────────────────────────────┘
```

| Concern | Where it lives | Why |
| --- | --- | --- |
| Selected colours, finishes, view, lighting | `src/store` — plain objects | Serialisable, so it can go in a URL, in localStorage, and on an undo stack |
| `THREE.MeshStandardMaterial` instances | `src/three/materialRegistry.ts` — a plain `Map` | GPU resources have identity and lifetime. In a store they'd get compared, spread and cloned |
| Wiring one to the other | `src/components/canvas/StoreBridge.tsx` | Renders `null`; its only job is subscriptions |

What happens when you click a swatch:

```
Tap swatch → store.set → subscribe(per-zone) → material.color.set() → invalidate()
```

No component re-renders. The verification suite asserts this rather than
asserting the intent: after a colour change, `renderCounts` is empty, the
material's `color` differs, `material.version` is unchanged (so no shader
recompile), and the framebuffer hash differs (so it reached the screen).

### Notable decisions

**`frameloop="demand"`.** Nothing renders unless something calls `invalidate()`.
Measured: **0 `gl.render()` calls over 5 seconds while idle.** The cost is that
damped camera motion needs continuous frames, so `CameraRig` flips the loop to
`always` for the duration of a transition and hands it back. Forgetting that is
the classic "why is my camera animation frozen" bug in demand mode.

**The product is generated, not downloaded.** Free model libraries almost never
ship a product with five *separately named* materials — they arrive merged into
one, which makes a data-driven configurator impossible. `scripts/build-model.mjs`
builds the headphones from primitives and exports a real `.glb` via three's
`GLTFExporter`, merging geometry per material so the asset is exactly five
meshes and five materials. `material.name` is the contract between asset and
code; `product.manifest.ts` is the only place it's written down.

**No texture files either.** Normal and roughness maps are synthesised into
`Uint8Array` buffers at first use (`proceduralTextures.ts`) — tiling value noise
through an fBm stack, then a central-difference pass to turn a height field into
a tangent-space normal map. Generation is synchronous because the source is a
loop over a 256² buffer, not a fetch, which removes the async texture-cache race
rather than working around it.

**Framing is solved, not hand-tuned.** `lib/framing.ts` projects the eight
corners of a view's focus box into camera space and solves for the exact minimum
distance. Portrait viewports pull back on their own, with no per-breakpoint table.

**Lighting is procedural.** Four environment rigs built from `<Lightformer>`
planes rather than HDRI downloads — the whole app is one network asset (the
`.glb`), and each preset reads as lighting craft rather than an opaque `.hdr`.

---

## Bugs that only a browser could find

Every one of these typechecked cleanly, built cleanly, and produced a blank or
subtly-wrong screen. They're the argument for the verification suite existing.

**1. `Record<string, T>` hid a runtime `undefined`.**
`FINISHES_FOR_ZONE` was typed `Record<string, readonly FinishId[]>`, which tells
TypeScript the lookup can never be `undefined`. So the `?? FINISH_LIST` fallback
looked like dead code — and returned the wrong shape when it actually ran, giving
`FINISHES[definition] === undefined` and a `.label` crash on first render. The
whole app rendered nothing. Fixed by typing it `Partial<Record<ZoneId, ...>>`,
which is what it always was. *Typecheck passing is not evidence that code runs.*

**2. Perspective framing.** The original camera solver fitted half-extents at the
*target* plane — an orthographic assumption applied to a perspective camera. In
Profile view the earcup sits ~0.7 units nearer the camera than the origin, so it
projected ~26% larger than predicted and fell off the bottom of the frame. No
amount of staring at numbers found this; measuring the product's on-screen
bounding box from a pixel readback did, and it's now a per-view regression test
at two viewports.

**3. The composer silently broke the contact shadow.** `postprocessing`'s
`EffectComposer` sets `gl.autoClear = false`, because it manages clearing itself.
drei's `ContactShadows` builds its depth map by rendering into its own render
target and relies on the renderer clearing that target first — so with the
composer mounted, the target inherited stale contents and the shadow plane
rendered at full opacity across its *entire* area. On screen: a faint rectangle
drifting over the background with its far edge showing as a horizon line.
Subtle on dark, obvious on light, and it only appears when a composer is present,
which is exactly what makes it confusing. `ContactShadowFix.tsx` re-asserts the
flag at `useFrame` priority −1 — ahead of ContactShadows (0) and the composer (1).

Three wrong theories preceded that one (clear colour, `far` range, blur radius),
each disproved by reading the actual pixels rather than reasoning about them.

**4. A layout collision.** At exactly 1024px the view tabs centred across the
full width and slid under the control panel, making the right-hand chips
physically unclickable. Found because the test harness couldn't click them.

---

## Measured performance

Numbers from `npm run verify` against the production build in headless Chromium
(SwiftShader — a software rasteriser, so frame timings are pessimistic; the
geometry, memory and idle figures are hardware-independent).

| Metric | Value |
| --- | --- |
| Draw calls per frame | 11 |
| Triangles per frame | 28,930 (14,464 model + shadow pass) |
| Textures | 35 |
| Geometries | 23 |
| Shader programs | 17 |
| **Renders while idle (5s)** | **0** |
| Time to model ready | ~0.9 s (software rasteriser) |

### Bundle

| Chunk | Raw | Gzip |
| --- | --- | --- |
| `index.js` — shell, UI, state | 230 KB | **72 KB** |
| `CanvasStage.js` — three, R3F, postprocessing | 1,258 KB | **373 KB** |
| `index.css` | 28 KB | 5.8 KB |
| `aura-one.glb` | 368 KB | **129 KB** |

The canvas sits behind a `React.lazy` boundary, so roughly a megabyte of graphics
code stays off the critical path: the shell, panel and loading overlay paint from
the 72 KB chunk while the 3D bundle streams in behind them. Chunking is left to
the lazy boundary rather than hand-written `manualChunks` — splitting `three` out
of a chunk that only `three` consumes would add a request without moving anything
off the critical path.

### Optimisation choices

- `antialias: false` on the context, SMAA in the composer. MSAA on the default
  framebuffer does nothing once you render through a composer — it only costs.
- `dpr={[1, 2]}`, dropping to `[1, 1]` on the low-quality path.
- Shadow camera frustum fitted to the model's known radius (±1.44) rather than
  three's default ±5, which spends most of the map on empty space.
- One shadow-casting light. `shadow.mapSize` 2048 → 1024 on decline.
- Adaptive quality samples frame times *only while frames arrive back-to-back*.
  drei's `<PerformanceMonitor>` assumes a continuously rendering scene, so in
  demand mode an idle gap reads as a catastrophic frame time and trips a
  downgrade immediately. This measures directly and ignores idle gaps.
- Bloom is thresholded at 0.82 rather than global — it should catch the citrus
  accent ring and specular hits, not act as a 2012 lens-flare preset.

---

## Verification

`npm run verify` drives a real Chromium with a real WebGL context and asserts
against the live GPU objects exposed on `window.__aura`, because a screenshot of
a blank canvas passes silently.

**30 checks, all passing.** The ones that matter:

- `renderer.info` is read *after a direct scene render that bypasses the composer*.
  Otherwise it reports 1 draw call and 1 triangle — the composer's final
  fullscreen pass — for a scene that drew 14,464.
- The framebuffer is read back and hashed, so "the colour changed" means it
  reached the screen, not just the material object.
- Product bounds are measured per view at 1440×900 and 390×844; a view whose
  bounds touch the frame edge fails.
- Background uniformity is asserted in both themes, as a regression for bug 3.
- Idle render count must be exactly zero, polled until the page is genuinely
  quiet rather than slept for a fixed time.

`npm run verify` writes screenshots and `report.json` to `verification/`.

---

## Deploying

Two independent targets, both from the same source.

### Vercel

`vercel.json` pins the framework, build command and output directory so nothing
is left to auto-detection, and sets cache headers: hashed files under `/assets/`
are immutable for a year, the un-hashed `aura-one.glb` for a week, plus
`nosniff` and a referrer policy.

Import the repo at [vercel.com/new](https://vercel.com/new) and accept the
defaults — Vite is detected, `npm run build` runs, `dist/` is served. No
environment variables are needed; the app has no backend and no runtime config.
Connecting it this way means every future `git push` redeploys automatically,
with a preview URL per branch.

Or, for a one-off deploy from the CLI:

```bash
npx vercel login
npx vercel --prod
```

The CLI route produces a standalone deployment with no Git link, so pushes to
`main` will **not** update it. Prefer the import flow unless you specifically
want a throwaway.

### The published preview link

The `workbuddy_sites_deploy` target publishes the pre-built `dist/` directory
directly, which is why it needs no install or build step inside the sandbox —
and therefore cannot drift from the bundle that `npm run verify` passed against.
Re-publishing the same directory reuses the sandbox and **replaces** whatever is
behind the existing link.

### A note on the asset pipeline

`public/models/aura-one.glb` is committed, not built on demand. `npm run asset`
regenerates it, but nothing in the deploy path depends on that running — the
`.glb` is a checked-in artefact, and the app's only network request.

---

## What I'd do differently

- **Reach for a bounding-sphere fit before an exact solve.** The corner-projection
  solver is correct and cheap, but I only arrived at it after shipping a wrong
  version. A conservative sphere fit would have been obviously right on day one,
  then been tightened once there was something on screen to look at.
- **Never trust a `Record<string, T>` lookup to be non-`undefined`.** `strict`
  mode gave false confidence for exactly this reason. Enabling
  `noUncheckedIndexedAccess` catches this class of bug; I tried it and it produced
  ~16 findings, mostly noise from typed-array indexing, so I fixed the real ones
  individually instead. On a larger codebase the flag would be worth the noise.
- **Verify visually sooner.** The first version typechecked and built perfectly
  and rendered nothing at all. The gap between "compiles" and "works" is larger in
  graphics than anywhere else I've worked.
- **Prefer APIs that don't share global renderer state.** drei's `<ContactShadows>`
  is convenient but couples to `gl.autoClear` through a render target it owns.
  Knowing that, I'd reach for an explicit ground plane with `ShadowMaterial`, or
  write the depth pass myself.
- **The mobile bottom sheet doesn't account for itself.** The product is framed
  against the full viewport, so the sheet covers the lower fifth. It works, but
  the framing solver should be told about the occlusion.

---

## Layout

```
scripts/
  build-model.mjs        generates the .glb from primitives
  verify.mjs             browser verification suite
src/
  config/                manifest · palette · finishes · views   ← all data, no logic
  store/                 zustand store · URL serialisation · bootstrap
  three/                 material registry · procedural textures · debug handle
  lib/                   framing solver · pricing · colour · hooks
  components/canvas/     Scene · ProductModel · CameraRig · lighting · effects
  components/ui/         panel · swatches · finish picker · light dial · sheet
verification/            screenshots + report.json from the last run
```

Adding a sixth configurable zone means adding one entry to `ZONES` in
`product.manifest.ts` and one material name in the asset. Every UI section,
swatch group, material lookup and pricing line is generated from that array.

## Controls

| Input | Action |
| --- | --- |
| `1`–`5` | Camera view presets |
| `R` | Reset configuration |
| `⌘/Ctrl + Z` | Undo · add `Shift` to redo |
| Drag the model | Orbit (interrupts a camera transition) |
| Click the model (dev) | Log the zone and material under the cursor |

Open the console and inspect `window.__aura` to poke at the live scene graph.

---

*AURA One is a fictional product. Nothing here is for sale.*
