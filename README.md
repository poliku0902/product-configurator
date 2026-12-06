# AURA One

An interactive 3D configurator for a pair of headphones that don't exist. Pick a colour and
finish for each part, switch between camera angles, and drag the key light around.

![AURA One demo](demo.gif)

**Live:** https://product-configurator-joshuwa1.vercel.app
**Source:** https://github.com/poliku0902/product-configurator

React 19, TypeScript, Vite, @react-three/fiber, drei, postprocessing, zustand, Tailwind 4.

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # strict TypeScript check (tsc --noEmit)
npm run build      # typecheck + production build
npm run asset      # regenerate public/models/aura-one.glb
npm run verify     # browser WebGL tests, needs a server on :4173
npm run gif        # re-record demo.gif from the live site
```

## The main idea

React re-renders components. The GPU wants long-lived objects you mutate yourself. Those two
things don't mix, and a configurator is where it shows. The obvious approach is to keep the
selected colour in component state and let the scene re-render when it changes. That works
until someone drags the colour picker, at which point you're doing 60 re-renders a second to
change three floats.

So the rule here is that changing a colour mutates a material and re-renders nothing. State
holds plain data and never touches a THREE object. The render layer owns the GPU objects and
never reads React state. A subscription sits between them.

```
React UI (panel, tabs, sliders)
      |  reads and writes
      v
zustand store - plain data, no THREE objects
      |  subscribe()
      v
react-three-fiber scene - owns the GPU objects
```

When you click a swatch:

```
click -> store.set -> per-zone subscription -> material.color.set() -> invalidate()
```

No component re-renders. That's asserted in the test suite rather than just claimed: after a
colour change, the render counts are empty, the material's colour is different, `material.version`
is unchanged (so no shader recompile), and the framebuffer hash is different (so it reached the
screen).

## Decisions worth explaining

**`frameloop="demand"`.** Nothing renders unless something calls `invalidate()`. Measured at 0
`gl.render()` calls over 5 seconds while idle. The catch is that damped camera movement needs
continuous frames, so `CameraRig` switches the loop to `always` for the length of a transition
and switches it back afterwards. Forget that and the camera animation just doesn't move.

**The model is generated, not downloaded.** Free model libraries almost never have a product
with five separately named materials; they arrive merged into one, and a data-driven
configurator needs the names. `scripts/build-model.mjs` builds the headphones out of three.js
primitives and exports a real `.glb` with `GLTFExporter`, merging geometry per material so the
result is exactly five meshes and five materials. `material.name` is the contract between the
asset and the code, and `product.manifest.ts` is the only place it's written down. (The exporter
needs `FileReader` for the binary path, which Node doesn't have, so the script shims it.)

**No texture files either.** Normal and roughness maps are built into `Uint8Array` buffers on
first use in `proceduralTextures.ts`: tiling value noise through an fBm stack, then a
central-difference pass to turn the height field into a tangent-space normal map. It's
synchronous because the source is a loop over a 512x512 buffer rather than a fetch, which
removes the async texture-cache race instead of working around it.

**Framing is solved rather than hand-tuned.** `lib/framing.ts` projects the eight corners of a
view's focus box into camera space and solves for the minimum distance that fits. Portrait
viewports pull back on their own, so there's no second table of camera positions per breakpoint.

**Lighting is procedural too.** Four environment rigs built from `<Lightformer>` planes instead
of HDRI downloads. The whole app is one network request (the `.glb`), and each preset is
something you can read and edit rather than an opaque `.hdr`.

## Bugs that took a while

All four of these typechecked and built cleanly before anyone noticed anything was wrong.

**A `Record<string, T>` hid a runtime undefined.** `FINISHES_FOR_ZONE` was typed
`Record<string, readonly FinishId[]>`, which tells TypeScript the lookup can never be
`undefined`. So my `?? FINISH_LIST` fallback looked like dead code and actually returned the
wrong shape, giving `FINISHES[definition] === undefined` and a `.label` crash on the first
render. The whole app rendered nothing. Changed it to `Partial<Record<ZoneId, ...>>`, which is
what it always was.

**Framing assumed an orthographic camera.** The first version fitted half-extents at the target
plane. In the Profile view the earcup sits about 0.7 units closer to the camera than the origin,
so it projected about 26% bigger than predicted and fell off the bottom of the frame. Measuring
the product's on-screen bounding box from a pixel readback found it; staring at the numbers
didn't. It's a per-view test at two viewports now.

**The composer quietly broke the contact shadow.** postprocessing's `EffectComposer` sets
`gl.autoClear = false` because it does its own clearing. drei's `ContactShadows` builds its
depth map by rendering into its own render target and depends on the renderer clearing that
target first. With the composer mounted it inherited stale contents, so the shadow plane
rendered at full opacity across its whole area: a faint rectangle over the background with its
far edge showing as a horizon line. Barely visible in dark mode, obvious in light, and only
present when a composer is running. `ContactShadowFix.tsx` re-asserts the flag at `useFrame`
priority -1, ahead of ContactShadows (0) and the composer (1). I had three wrong theories before
that one, and reading the pixels killed each of them faster than reasoning about it did.

**A layout collision at 1024px.** The view tabs were centred across the full width and slid
under the control panel, which made the right-hand chips unclickable. The test harness couldn't
click them, which is how I found it.

## Performance

Numbers from `npm run verify` against the production build in headless Chromium. That runs on
SwiftShader, so the frame timings are pessimistic; the geometry, memory and idle figures don't
depend on the GPU.

| | |
| --- | --- |
| Draw calls per frame | 11 |
| Triangles per frame | 68,306 (model + shadow pass) |
| Textures | 35 |
| Geometries | 23 |
| Shader programs | 17 |
| Renders while idle (5s) | 0 |
| Time to model ready | ~0.9s (software rasteriser) |

Bundle sizes:

| Chunk | Raw | Gzip |
| --- | --- | --- |
| `index.js` (shell, UI, state) | 241 KB | 74.6 KB |
| `CanvasStage.js` (three, R3F, postprocessing) | 1,259 KB | 373 KB |
| `index.css` | 38 KB | 7.2 KB |
| `aura-one.glb` | 777 KB | 390 KB |

The canvas is behind a `React.lazy` boundary, so about a megabyte of graphics code stays off the
critical path: the shell, panel and loading overlay paint from the 74.6 KB chunk while the 3D
bundle streams in behind them. I left chunking to that boundary rather than writing
`manualChunks` rules, since splitting `three` out of a chunk that only `three` uses would add a
request without moving anything off the critical path.

Other things that mattered:

- `antialias: false` on the context, SMAA in the composer. MSAA on the default framebuffer does
  nothing once you render through a composer.
- `dpr={[1, 2]}`, dropping to `[1, 1]` on the low quality path.
- Shadow camera frustum fitted to the model's radius (±1.44) instead of three's default ±5,
  which wastes most of the map on empty space.
- One shadow-casting light, 2048 map size dropping to 1024.
- Adaptive quality samples frame times only while frames are arriving back to back. drei's
  `<PerformanceMonitor>` assumes a continuously rendering scene, so in demand mode an idle gap
  reads as a terrible frame time and trips a downgrade immediately.
- Bloom is thresholded at 0.90 instead of global, and toned down in light mode so it catches
  specular hits and the accent ring without washing out the studio backdrop.

## Interface

The shell stays out of the product's way:

- **Monochrome-first studio chrome** (`Instrument Sans`, `Inter`, and `JetBrains Mono`) over warm
  obsidian dark (`#0b0b0a`) and gallery paper light (`#f5f3ee`) backdrops, reserving the citrus
  accent for focus rings, active indicators, and the key-light beacon.
- **Two-mode floating panel (`Materials` / `Lighting`)** on desktop that hugs its content without
  clipping controls, with live per-zone colour dots, material swatch previews, custom hairline
  range sliders, a hemisphere key-light dial, and a collapsible configured price breakdown.
- **Bottom-centred camera presets** on desktop (keeping the upper stage clear), an expandable
  **Specs** summary sheet with keyboard shortcut reference, and a top-left **Telemetry** readout.
- **Responsive mobile & tablet dock** with a non-clipping peek bar (live 5-zone palette strip,
  animated price, and quick actions) that expands to half or full height via drag or tap.

## Tests

`npm run verify` drives a real Chromium with a real WebGL context and checks things against the
live GPU objects on `window.__aura`, because a screenshot of a blank canvas passes silently.

30 checks, all passing. The ones worth knowing about:

- `renderer.info` is read after a direct scene render that bypasses the composer. Otherwise it
  reports 1 draw call and 1 triangle, which is the composer's final fullscreen pass, for a scene
  that drew 68,306.
- The framebuffer is read back and hashed, so "the colour changed" means it reached the screen
  rather than just the material object.
- Product bounds are measured per view at 1440x900 and 390x844. A view whose bounds touch the
  frame edge fails.
- Background uniformity is checked in both themes, as a regression for the contact shadow bug.
- Idle render count has to be exactly zero, polled until the page is genuinely quiet rather than
  slept for a fixed time.

Screenshots and `report.json` are written locally to `verification/` (gitignored).

## Deploying

Vercel picks up `vercel.json`, which pins the framework, build command and output directory and
sets cache headers: a year immutable for hashed files under `/assets/`, a week for
`aura-one.glb`, plus `nosniff` and a referrer policy. Import the repo at vercel.com/new and
accept the defaults. No environment variables, no backend.

Two things that bit me here:

- Vercel turns on Vercel Authentication by default for new projects, which gates every request
  including static assets behind a Vercel login. The build goes green and the site looks fine to
  you while being invisible to everyone else. `curl -s -D - -o /dev/null <url> | grep -i location`
  returning a 302 to `vercel.com/sso-api` means it's gated.
- Use the production alias (`product-configurator-joshuwa1.vercel.app`), not the per-deployment
  hostname, which contains a build hash and is frozen to that build.

## What I'd change

- I'd reach for a bounding-sphere fit before an exact solve. The corner-projection solver is
  correct and cheap, but I only got there after shipping a wrong version. A sphere fit would
  have been obviously right on day one and could have been tightened later.
- `strict` mode gave me false confidence about the `Record<string, T>` lookup. Enabling
  `noUncheckedIndexedAccess` catches that class of bug. I tried it and got about 16 findings,
  mostly noise from typed-array indexing, so I fixed the real ones by hand. On a bigger codebase
  the flag would probably be worth the noise.
- Verify visually sooner. The first version compiled and built perfectly and rendered nothing.
  The gap between "compiles" and "works" is wider in graphics than anywhere else I've worked.
- The mobile bottom sheet doesn't account for itself. The product is framed against the full
  viewport, so the sheet covers the lower fifth. It works, but the framing solver should know
  about the occlusion.

## Layout

```
scripts/
  build-model.mjs        generates the .glb from primitives
  verify.mjs             browser test suite
  make-gif.mjs           records and encodes demo.gif
src/
  config/                manifest, palette, finishes, views - all data, no logic
  store/                 zustand store, URL serialisation, bootstrap
  three/                 material registry, procedural textures, debug handle
  lib/                   framing solver, pricing, colour, hooks
  components/canvas/     scene, model, camera rig, lighting, effects
  components/ui/         panel, swatches, finish picker, light dial, sheet
verification/            gitignored screenshots and report.json from npm run verify
```

Adding a sixth configurable zone means adding one entry to `ZONES` in
`product.manifest.ts` and one material name in the asset. Every UI section, swatch group,
material lookup and price line is generated from that array.

## Controls

| | |
| --- | --- |
| `1`-`5` | camera view presets |
| `R` | reset |
| `Cmd/Ctrl + Z` | undo, add `Shift` to redo |
| drag the model | orbit, interrupts a camera transition |
| click the model (dev) | logs the zone and material under the cursor |

`window.__aura` is the live scene graph if you want to poke at it in the console.

## License

[MIT](LICENSE) — AURA One is a made-up product. Nothing here is for sale.
