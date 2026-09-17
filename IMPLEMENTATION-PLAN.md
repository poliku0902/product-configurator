# AURA One — Interactive 3D Product Configurator

**Implementation plan** · target: portfolio showcase for WebGL / graphics-programming roles
**Stack:** React 19 + TypeScript + Vite · @react-three/fiber + drei + postprocessing · zustand · Tailwind CSS v4
**Status:** plan only — nothing built yet

---

## 0. Decisions up front

| Question | Decision | Why |
| --- | --- | --- |
| Configurator or data visualizer? | **Configurator** | Every feature you listed (glTF load, colour/texture swap, camera views, lighting control) is a configurator feature. The data-viz variant is covered in §17. |
| Next.js or Vite? | **Vite + React** | See §2. Zero SSR friction, and the whole app is client-side by nature. |
| Demo product | **"AURA One" over-ear headphones** | 5 clean material zones, metal + fabric + leather so PBR actually shows, and lighting is thematically native to the product. Swap the model later without touching code (§3). |
| State library | **zustand** (+ `subscribeWithSelector`, `zundo`) | Canonical R3F pairing; avoids context re-render storms. |
| Render loop | **`frameloop="demand"`** | Renders only when something changes. Biggest single perf win, and a great interview talking point. |

### What this project is actually proving
Not "I can use Three.js." It's proving you understand **the boundary between React's render cycle and the GPU's frame cycle** — that a colour change should mutate a material, not re-render a component tree. That's the thing that separates a configurator from a `<model-viewer>` tag, and it's what §5 and §6 are built around.

---

## 1. Scope

### In scope (v1)
- Load a `.glb`/`.gltf` product with named material zones
- Per-zone colour swap with a curated palette + free colour picker
- Per-zone texture/finish swap (matte / leather / brushed metal / fabric), procedurally varied
- 4–5 animated camera view presets with interruptible transitions
- User-controlled lighting: environment preset, key-light azimuth + elevation + intensity, accent colour
- Shareable config via URL, persisted locally
- Responsive UI: floating glass panel on desktop, bottom sheet on mobile
- Polished presentation: contact shadows, bloom, vignette, film grain, loading progress

### Explicitly out of scope (v1)
- Checkout, cart, real pricing backend
- AR / WebXR (`<model-viewer>` does it better; mention it as "considered and deferred")
- Multiplayer / collaboration
- Admin CMS for product data

> Scope discipline is itself a portfolio signal. "I chose not to build AR and here's why" reads better than a half-working AR button.

---

## 2. Framework decision: Vite, not Next.js

Your portfolio is zero-build vanilla HTML on Vercel. This is a **second, separate deploy target** — a live demo you link to, not something you inline into the portfolio.

| | Vite + React | Next.js App Router |
| --- | --- | --- |
| SSR | N/A — pure client app | Must wrap the canvas in `dynamic(..., { ssr: false })`; every R3F component needs `'use client'` |
| HMR speed | Instant | Slower (server + client graph) |
| First paint | Static shell + poster image | Same, once you disable SSR for the canvas |
| Deploy | `vite build` → static → Vercel | Vercel-native, but you're paying for a server you never use |
| Failure modes | Few | `window is not defined`, hydration mismatches, `three` in the server bundle |

**Verdict: Vite.** Next's real strengths (RSC, server data, SEO) are all irrelevant to a canvas app, and SSR + WebGL is a known footgun that costs you a day for zero benefit.

**When Next *would* win:** if you later want the product catalogue, pricing, and share-page OG images rendered server-side, or you specifically want "Next.js" on the CV for the PH job market. If that matters to you, the migration is mechanical: add `'use client'` to the canvas subtree, `dynamic` import it with `ssr: false`, and keep everything else identical. **The architecture below is framework-agnostic.**

---

## 3. Asset strategy — solve this first

This is the single biggest schedule risk. Do not build UI against a placeholder model and hope to swap it later; pick the model in week 1.

### Model requirements
1. **CC0 or self-authored** — no Nike/Apple/Sony branding. Using a trademarked product is a legal problem and looks naive on a portfolio.
2. **Named, distinct materials** — not one merged material. This is non-negotiable; it's what makes the configurator data-driven.
3. **Poly budget** under ~150k triangles, ideally 30–60k.
4. **Clean UVs** per zone, so texture swapping doesn't smear.

### Where to look
- **KhronosGroup `glTF-Sample-Assets`** — CC0/CC-BY reference models, guaranteed-correct glTF. Best for pipeline dev.
- **Poly Haven** — CC0 models + HDRIs. Your studio HDRIs should come from here.
- **Poly Pizza / Kenney / Quaternius** — CC0, low-poly, good for a stylised product.
- **Sketchfab** — filter to CC0 only. Read the licence, not the thumbnail.

### If nothing fits: build the product yourself
A **stylised, low-poly product you modelled** is a *stronger* portfolio artefact than a downloaded asset, because you can say "I modelled it, I unwrapped it, I authored the material zones." Blender → glTF export, 5 separate materials assigned per zone. A mechanical keyboard, desk lamp, or speaker is very achievable in a weekend and sidesteps licensing entirely.

### The manifest — the contract between asset and code
Everything downstream reads this file. Nothing in the codebase hardcodes a material name.

```ts
// src/config/product.manifest.ts
export const product = {
  id: 'aura-one',
  name: 'AURA One',
  model: '/models/aura-one.glb',
  poster: '/models/aura-one-poster.webp',   // LCP image, shown before the canvas mounts
  cameraTarget: [0, 0.05, 0],               // model-space focus point
  bounds: { radius: 1.0 },                  // used to fit camera + shadow frustum
  zones: [
    { id: 'shell',   label: 'Shell',      material: 'Shell_Mat',   kind: 'color+texture', default: 'midnight' },
    { id: 'pads',    label: 'Ear pads',   material: 'Pad_Mat',     kind: 'color+texture', default: 'charcoal' },
    { id: 'band',    label: 'Headband',   material: 'Band_Mat',    kind: 'color+texture', default: 'sand' },
    { id: 'metal',   label: 'Hardware',   material: 'Metal_Mat',   kind: 'finish',        default: 'steel' },
    { id: 'accent',  label: 'Accent',     material: 'Accent_Mat',  kind: 'color',         default: 'citrus' },
  ],
} as const
```

**Zone inspector (build this in phase 1).** A dev-only mode that raycasts on click and logs `intersection.object.material.name`. Ten lines of code that save you hours of guessing at material names in Blender. Put it behind `import.meta.env.DEV`.

---

## 4. Component architecture

Three tiers, one hard boundary: **React owns the UI and the config values. It does not own materials.**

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

The bottom boundary is a `subscribe` callback, not a prop. That's the whole trick.

### Component tree

```
App
├─ CanvasStage                      ← <Canvas>, dpr, gl props, frameloop="demand"
│  ├─ Suspense → LoadingOverlay     ← driven by useProgress()
│  ├─ Scene
│  │  ├─ StudioEnvironment          ← <Environment> + <Lightformer> rig
│  │  ├─ KeyLightRig                ← shadow-casting dir light, user-driven
│  │  ├─ ProductModel               ← useGLTF, zone→material registry
│  │  ├─ ContactShadowPlane         ← <ContactShadows> — grounds the product
│  │  ├─ CameraRig                  ← <CameraControls> + view presets
│  │  ├─ EffectStack                ← Bloom · Vignette · Noise · SMAA
│  │  └─ PerfGuard                  ← <PerformanceMonitor> + <AdaptiveDpr>
│  └─ ZoneInspector                 ← DEV only
├─ UIConfigurator
│  ├─ ViewTabs                      ← desktop: top-right chips / mobile: horizontal scroll
│  ├─ ControlPanel                  ← desktop: floating right panel
│  │  ├─ ZoneSection (×5)           ← generated from manifest.zones
│  │  │  ├─ ColorSwatchGrid
│  │  │  └─ TexturePicker
│  │  ├─ LightingPanel
│  │  └─ PriceSummary
│  ├─ BottomSheet (mobile)          ← drag handle, snap points
│  └─ ActionBar                     ← Reset · Share · Screenshot
└─ Fallback                         ← WebGL unsupported / model load failed
```

**Rule:** `ZoneSection` is generated from the manifest. Adding a sixth zone means editing one array, not writing a component. That's the difference between a demo and a product.

### Canvas root

```tsx
<Canvas
  frameloop="demand"                          // render only on invalidate()
  dpr={[1, 2]}                                // clamp; never render at DPR 3
  shadows                                   // soft PCF
  gl={{ antialias: false, powerPreference: 'high-performance' }}  // AA comes from SMAA
  camera={{ fov: 35, near: 0.1, far: 100, position: [2.4, 0.6, 3.2] }}
  onCreated={({ gl, scene }) => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.0
    // KTX2 transcoder path if you use compressed textures
  }}
>
```

`antialias: false` is deliberate — when you run post-processing, the composer renders to an offscreen buffer and MSAA does nothing except cost you. SMAA in the effect stack handles edges instead.

---

## 5. State management

### Store shape

```ts
// src/store/useConfiguratorStore.ts
type ZoneSelection = { color: string; texture: TextureId; finish?: FinishId }

interface ConfigState {
  // --- serialisable config (the only thing that goes in the URL) ---
  zones: Record<ZoneId, ZoneSelection>
  view: ViewId
  lighting: { preset: EnvPreset; intensity: number; azimuth: number; elevation: number; accent: string }

  // --- UI state (never serialised) ---
  ui: { activeZone: ZoneId; panelOpen: boolean; quality: 'high' | 'low' }

  // --- actions ---
  setZoneColor: (z: ZoneId, hex: string) => void
  setZoneTexture: (z: ZoneId, t: TextureId) => void
  setView: (v: ViewId) => void
  setLighting: (patch: Partial<ConfigState['lighting']>) => void
  reset: () => void
  applySnapshot: (s: Snapshot) => void
}
```

### Why zustand and not Context

Context re-renders every consumer on any change. With a colour picker firing on `onChange` (60 events/sec while dragging), that's 60 full React renders per second of the entire scene tree. zustand lets a component subscribe to *one slice*:

```ts
const shellColor = useConfiguratorStore(s => s.zones.shell.color)  // re-renders only when shell colour changes
const lighting   = useConfiguratorStore(useShallow(s => s.lighting))
```

### The three subscriptions that matter

```ts
// 1. Colour → material. IMPERATIVE. No React involvement at all.
useConfiguratorStore.subscribe(
  s => s.zones.shell.color,
  hex => registry.get('shell').color.set(hex),   // mutate the GPU object
)

// 2. Texture swap → needs a load, so it's async and must not race
useConfiguratorStore.subscribe(
  s => s.zones.shell.texture,
  async (id, prevId) => {
    const tex = await textureCache.get(id)
    const mat = registry.get('shell')
    mat.map = tex
    mat.needsUpdate = true          // required when swapping maps
    invalidate()                    // demand-mode: ask for one frame
  },
)

// 3. Anything visual → one frame. Wire this once, globally.
useConfiguratorStore.subscribe(() => invalidate())
```

Subscriptions live in a `<StoreBridge />` component that renders `null` — an effect-only component whose entire job is wiring state to GPU. Mount it inside `<Canvas>` so it has access to `useThree(state => state.invalidate)`.

### Undo/redo
`zundo`'s `temporal` middleware, ~30 steps, `partialize` to the config slice only. Wire `Cmd/Ctrl+Z`. Small feature, disproportionate polish payoff.

### URL + persistence
```
?shell=midnight&pads=charcoal&band=sand&metal=steel&accent=citrus&tex=leather&view=detail&light=studio&int=1.2
```
- Parse on boot → `applySnapshot()` before first render, so there's no flash of default config.
- Write with `history.replaceState` (never `pushState` — you'd flood the back button).
- Debounce writes to ~300ms.
- `localStorage` mirrors the URL so a returning visitor gets their last build.
- **This is your "Share this build" feature.** A configurator you can't share is a toy.

### Pricing (optional but cheap)
A `pricing.ts` that maps zone selections to deltas and renders an animated total. It makes the demo read as a *product*, not a graphics exercise. Keep it clearly fictional.

---

## 6. Material system — colour and texture swapping

### The registry

```ts
// src/three/materialRegistry.ts  — lives OUTSIDE React
const registry = new Map<ZoneId, THREE.MeshStandardMaterial>()

export function buildRegistry(root: THREE.Object3D) {
  root.traverse(o => {
    if (!(o as THREE.Mesh).isMesh) return
    const mesh = o as THREE.Mesh
    const zone = zoneByMaterialName(mesh.material.name)   // from the manifest
    if (!zone) return
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone()  // CRITICAL
    mesh.material = mat
    registry.set(zone.id, mat)
  })
}
```

Three things this gets right:

1. **`.clone()` is mandatory.** `useGLTF` caches the parsed scene. If two zones share one material instance — or if you ever render the model twice — mutating `color` bleeds across zones. Cloning once at load makes each zone independent.
2. **The registry is a plain `Map`, not React state.** Materials are GPU resources with identity and lifetime. Putting one in a store means it gets compared, cloned, and spread — all wrong.
3. **Traversal, not `gltf.nodes['Shell_Mat']`.** Node names in exported glTF are unreliable; material names are what you authored.

### Colour
`material.color.set(hex)`. In three r152+ colour management is on by default and `set()` interprets the string as sRGB — correct behaviour, no manual conversion needed.

**The tone-mapping trap:** ACES/AgX will make your palette's colours look different on the model than in the swatch. That's physically correct, but it will make you think your swatches are broken. Two fixes:
- Show a small **"true colour" chip** next to the picker at full saturation, and accept that the render is a *lit* interpretation.
- Keep palette entries as brand-agnostic mid-tone values; avoid neon (they clip badly under ACES).

### Texture / finish swapping
Two tiers, cheapest first:

**Tier 1 — procedural (do this first).** No assets, instant, and it demonstrates shader knowledge:
- *Matte* — roughness 0.9, metalness 0.0
- *Leather* — tiled CC0 normal map, roughness 0.65, subtle `bumpScale`
- *Brushed metal* — metalness 1.0, roughness map with anisotropic streaks, `envMapIntensity` up
- *Fabric* — normal map + sheen (via `MeshPhysicalMaterial` `sheen`/`sheenRoughness`)

**Tier 2 — image-based.** CC0 PBR sets from Poly Haven / ambientCG. Resize to **1024² or 2048²** (a 4K RGBA texture is 64 MB raw, ~85 MB with mipmaps — on mobile that's a crash, not a slow frame).

```ts
class TextureCache {
  private cache = new Map<string, THREE.Texture>()
  private pending = new Map<string, Promise<THREE.Texture>>()
  async get(id: TextureId) {
    if (this.cache.has(id)) return this.cache.get(id)!
    if (!this.pending.has(id)) this.pending.set(id, this.load(id))
    return this.pending.get(id)!
  }
}
```
The `pending` map is what stops ten rapid texture swaps from firing ten network requests and applying them out of order. **Refcount on dispose** if you ever unload.

### Colour space — the classic bug
Set `colorSpace = SRGBColorSpace` on **albedo/emissive only**. Normal, roughness, metalness, and AO maps must stay in **linear** (default `NoColorSpace`). Getting this backwards makes normal maps wash out and is very hard to debug visually.

### Custom shader (the resume centrepiece)
Once the above works, add **one** `onBeforeCompile` patch on the shell material — e.g. a subtle procedural micro-scratch layer that modulates roughness, driven by a `uScratchAmount` uniform you expose as a "Wear" slider. That's a real graphics-programming artefact: you can talk about injecting into `#include <roughnessmap_fragment>`, why you patched instead of writing a `ShaderMaterial` from scratch (you'd lose PBR lighting for free), and how you kept it cheap.

Don't do more than one. One well-understood custom shader beats four half-broken ones.

---

## 7. Camera transitions

Use **`CameraControls`** from drei (wraps the `camera-controls` library) — it gives damped motion, orbit limits, and an animated `setLookAt` that returns a promise.

```ts
// src/three/viewPresets.ts
export const VIEWS = {
  hero:   { pos: [2.4, 0.6, 3.2],  target: [0, 0.05, 0], fov: 35, label: 'Hero' },
  front:  { pos: [0, 0.1, 3.6],    target: [0, 0.05, 0], fov: 35, label: 'Front' },
  detail: { pos: [0.9, 0.35, 1.1], target: [0.1, 0.25, 0], fov: 28, label: 'Detail' },
  side:   { pos: [3.4, 0.2, 0.2],  target: [0, 0.05, 0], fov: 32, label: 'Profile' },
  top:    { pos: [0.2, 3.2, 1.2],  target: [0, 0.05, 0], fov: 32, label: 'Top' },
} as const
```

```tsx
const view = useConfiguratorStore(s => s.view)
useEffect(() => {
  const v = VIEWS[view]
  controls.enabled = false                              // no fighting mid-flight
  invalidate()                                          // demand mode: keep frames coming
  controls.setLookAt(...v.pos, ...v.target, true)       // smooth = true
    .then(() => { controls.enabled = true; invalidate() })
}, [view, controls])
```

### The details that make it feel professional

- **Interruptibility.** If the user grabs the model mid-transition, cancel it: listen for `pointerdown` on the canvas and call `controls.stop()`, then re-enable. A transition you can't interrupt feels broken.
- **`frameloop="demand"` interaction.** Damped camera motion needs continuous frames. Either keep calling `invalidate()` in a `useFrame` while `controls.active`, or temporarily set `frameloop="always"` during a transition and restore it after. Forgetting this is the #1 "why is my animation frozen" bug in demand mode.
- **Easing.** `camera-controls` uses smooth damping rather than a fixed-duration tween — frame-rate independent and interruptible by construction. If you need choreographed multi-step moves (orbit to the back *while* raising the key light), reach for **GSAP** with a timeline and drive the camera + light uniforms from it.
- **FOV shifts.** Changing FOV between views is a nice cinematic touch (28 for detail = compressed, flattering). Just make sure the model stays framed — see below.
- **Responsive framing.** On narrow viewports, pull the camera back or raise FOV so the product doesn't crop. Derive a distance multiplier from `aspect` and apply it to every preset, rather than hand-tuning two sets of coordinates.
- **`prefers-reduced-motion`.** Read it, and if set, jump instead of animate (`smooth = false`). Non-negotiable for an accessibility-conscious portfolio.
- **Orbit limits.** `minPolarAngle` / `maxPolarAngle` around 0.15π–0.85π, and clamp distance. Free-floating orbit lets users get lost under the floor.

---

## 8. Lighting system

### Environment
`<Environment>` with an HDRI drives 90% of how premium the product looks — more than any other single setting. Two options:

- **Studio (recommended):** build the environment from `<Lightformer>` planes — a large soft top box, two side strips, one rim. Fully procedural, **zero downloads**, and it's a real piece of lighting craft you can talk about. Exports as a cubemap via `<Environment resolution={256}>`.
- **HDRI:** Poly Haven CC0 `.hdr`, converted to `.exr`/`.ktx2` and **self-hosted**. Do not ship a dependency on a CDN for your lighting.

Ship 3–4 presets: **Studio · Softbox · Sunset · Rim**. Cross-fade between them rather than snapping.

### User-controlled key light
```ts
interface LightingState {
  preset: EnvPreset
  intensity: number      // 0 – 2.5
  azimuth: number        // 0 – 360°, rotates the key light around Y
  elevation: number      // 5 – 85°, from horizon to overhead
  accent: string         // rim-light colour
}
```
Convert azimuth/elevation to a position on a sphere around the model, place the shadow-casting directional light there, and point it at `manifest.cameraTarget`.

**Give it a drag handle.** A small hemisphere widget in the corner where you drag a dot to move the light — far better than two abstract sliders, and it looks great in a demo GIF. That's the single most screenshot-able part of the whole app.

### Shadows
- **One** shadow-casting light. Multiple shadow maps is the fastest way to tank framerate.
- Fit the shadow camera's orthographic frustum to `manifest.bounds.radius` — not the default ±5, which wastes most of the map's resolution.
- `shadow.mapSize` 2048 desktop / 1024 mobile. `shadow.bias ≈ -0.0005` to kill acne.
- **`<ContactShadows>` for grounding.** Cheap, no shadow-map cost, and it's what makes the product look like it's sitting on a surface rather than floating in the void. This is the highest polish-per-byte trick in the whole plan.
- Bloom on the accent/emissive only, via `luminanceThreshold` — bloom everything and it looks like a 2012 lens-flare preset.

---

## 9. Performance

### Budget

| Metric | Target (desktop) | Target (mobile) |
| --- | --- | --- |
| Frame time | < 8 ms | < 16 ms |
| Draw calls | < 100 | < 60 |
| Triangles | < 150k | < 80k |
| Texture memory | < 120 MB | < 50 MB |
| Max texture size | 2048² | 1024² |
| First interactive | < 2.5 s | < 4 s |
| 3D chunk (gzip) | < 350 KB | — |
| **Idle GPU** | **~0%** (`frameloop="demand"`) | same |

### Tactics, in order of impact

1. **`frameloop="demand"`.** The scene renders only when `invalidate()` is called. Idle GPU drops to roughly nothing, laptops stop spinning fans, and battery life on mobile stops being embarrassing. This is the headline perf feature — measure it and put the number in your README.
2. **DPR clamp `[1, 2]`** plus `<AdaptiveDpr pixelated />`. On a 3× phone you'd otherwise render 9× the pixels for no visible gain.
3. **`<PerformanceMonitor>`** — sample FPS, and on sustained drop flip a `quality` flag in the store that: disables bloom, halves shadow map size, drops DPR to 1. Graceful degradation beats a fixed quality setting.
4. **Meshopt compression** (`gltf-transform optimize --compress meshopt`) — typically 60–80% smaller than raw glTF, and decodes faster than Draco. If you use Draco, **self-host the decoder** in `public/draco/`.
5. **KTX2 / Basis textures** — GPU-compressed, ~4–8× less VRAM, and they upload without a decode stall. Requires wiring the transcoder path.
6. **`<Preload all />`** inside Suspense, after first paint — warm the shader cache so the first material swap doesn't hitch.
7. **Instancing** for any repeated geometry (screws, buttons, ports) via `InstancedMesh`. Draw calls are usually the real bottleneck, not triangles.
8. **Zero allocation in the frame loop.** Hoist every `new Vector3()` / `new Color()` out of `useFrame`. Allocating in a 60 Hz loop is what triggers GC pauses that show up as stutter.
9. **Dispose properly.** R3F auto-disposes objects it created, but **materials you cloned and textures you loaded manually are yours to dispose**. Leak one 2K texture per texture swap and you'll OOM the tab in about a minute of clicking.
10. **Lazy-load the canvas.** Render the poster image first (it's your LCP), then `React.lazy` the canvas in and cross-fade. This keeps the 3D bundle off the critical path.
11. **Post-processing budget:** SMAA + Bloom + Vignette + Noise only. Skip SSAO/DOF on mobile entirely; they're the two most expensive and least necessary effects here.

### Measuring it (do this, don't estimate)
- `<StatsGl />` behind a `?debug` flag.
- Chrome DevTools Performance profile of a texture swap — you should see the frame cost, not a React re-render cascade.
- `renderer.info` readout (calls / triangles / geometries / textures) printed to the console on demand.
- Record before/after numbers for demand-mode and DPR clamping. **Real numbers from your own build are worth more in an interview than any amount of "I optimised it."**

---

## 10. UI / responsive design

### Layout

**Desktop (≥1024px):** canvas full-bleed as the background. Floating panel ~360px on the right, `backdrop-blur`, semi-transparent, 1px border. View tabs as chips in the top-right. Price + actions pinned to the panel footer.

**Tablet (768–1023px):** panel becomes a narrower 300px column, view tabs move to the bottom-centre.

**Mobile (<768px):** canvas takes the full viewport; controls live in a **bottom sheet** with a drag handle and three snap points (peek 96px / half 45vh / full 88vh). View tabs scroll horizontally above the sheet.

### The R3F touch gotcha
R3F sets `touch-action: none` on the canvas. Consequence: **dragging anywhere over the canvas won't scroll the page.** So the bottom sheet must be a *sibling* element above the canvas, never a child of it, or the sheet's own drag will be swallowed. Test this on a real phone — it does not reproduce in Chrome DevTools' device emulator.

### Visual language
Tie it back to your portfolio so the two read as one body of work:
- **Type:** Fraunces (display) · Inter (body) · JetBrains Mono (labels, specs, the price readout)
- **Accent:** `#ff7a00` citrus — already your system accent, and it works beautifully as a rim-light colour
- **Surfaces:** your warm paper `#fbf8f3` in light, near-black in dark, with the canvas ambient shifting to match
- **Dark mode is the default** here, and it's the right call: a dark viewport makes the product the brightest thing on screen. Invert your portfolio's emphasis.

Tailwind config carries the same tokens as your portfolio's CSS custom properties — same names, so muscle memory transfers.

### Polish checklist
- Loading: real progress from `useProgress()` driving a percentage, not a spinner. Poster image visible underneath, cross-fading out.
- Swatch hover → a small live material-preview sphere (a tiny second `<Canvas>` or a cached render). Shows off that the material system is real.
- Price counter animates on change.
- Grain + vignette at low opacity — the difference between "WebGL demo" and "product photography".
- Empty/error states: WebGL unsupported → static poster + message; model load failure → poster + retry.
- Keyboard: arrow keys cycle views, `R` resets, `Cmd/Ctrl+Z` undoes.

---

## 11. Accessibility

Configurators are usually a11y disasters. Getting this right is a differentiator.

- **Colour swatches** need `aria-label="Shell: Midnight"`, `role="radio"` inside a `role="radiogroup"`, and a visible focus ring. Colour alone can never be the only signal.
- **Announce changes** via an `aria-live="polite"` region: "Shell set to Midnight." Screen-reader users otherwise get nothing from a canvas.
- **A text alternative for the product** — a `<details>` block listing the current configuration as plain text. This is also your SEO content and your share-page preview.
- **`prefers-reduced-motion`** → skip camera animation, disable grain/parallax.
- **`prefers-contrast: more`** → stronger panel borders, drop the transparency.
- **Run axe-core** at desktop and mobile, light and dark. You already do this for the portfolio and got zero violations — hold this project to the same bar.
- Canvas gets `role="img"` with an `aria-label` describing the current build.

---

## 12. File structure

```
product-configurator/
├─ public/
│  ├─ models/aura-one.glb            ← meshopt-compressed
│  ├─ models/aura-one-poster.webp    ← LCP image
│  ├─ textures/*.ktx2
│  └─ draco/                         ← self-hosted decoder (if used)
├─ src/
│  ├─ main.tsx
│  ├─ App.tsx
│  ├─ config/
│  │  ├─ product.manifest.ts         ← zones, defaults, model path
│  │  ├─ palette.ts                  ← curated colours
│  │  ├─ finishes.ts                 ← texture/finish definitions
│  │  └─ views.ts                    ← camera presets
│  ├─ store/
│  │  ├─ useConfiguratorStore.ts
│  │  ├─ selectors.ts
│  │  └─ urlState.ts                 ← parse + serialise
│  ├─ three/
│  │  ├─ materialRegistry.ts         ← the Map. no React.
│  │  ├─ textureCache.ts             ← dedup + refcount
│  │  ├─ StoreBridge.tsx             ← state → GPU subscriptions
│  │  ├─ applyZone.ts
│  │  └─ dispose.ts
│  ├─ components/
│  │  ├─ canvas/
│  │  │  ├─ CanvasStage.tsx
│  │  │  ├─ Scene.tsx
│  │  │  ├─ ProductModel.tsx
│  │  │  ├─ CameraRig.tsx
│  │  │  ├─ StudioEnvironment.tsx
│  │  │  ├─ KeyLightRig.tsx
│  │  │  ├─ EffectStack.tsx
│  │  │  ├─ PerfGuard.tsx
│  │  │  ├─ LoadingOverlay.tsx
│  │  │  └─ ZoneInspector.tsx        ← DEV only
│  │  └─ ui/
│  │     ├─ ControlPanel.tsx
│  │     ├─ ZoneSection.tsx
│  │     ├─ ColorSwatchGrid.tsx
│  │     ├─ TexturePicker.tsx
│  │     ├─ LightingPanel.tsx
│  │     ├─ LightDirectionDial.tsx
│  │     ├─ ViewTabs.tsx
│  │     ├─ BottomSheet.tsx
│  │     ├─ PriceSummary.tsx
│  │     ├─ ActionBar.tsx
│  │     └─ primitives/
│  ├─ shaders/
│  │  └─ wearPatch.ts                ← onBeforeCompile patch
│  ├─ lib/
│  │  ├─ pricing.ts
│  │  ├─ format.ts
│  │  └─ useReducedMotion.ts
│  └─ styles/index.css               ← Tailwind + design tokens
├─ tailwind.config.ts
├─ vite.config.ts
├─ IMPLEMENTATION-PLAN.md            ← this file
└─ README.md                         ← the technical writeup (§16)
```

### Packages
```
three  @react-three/fiber  @react-three/drei  @react-three/postprocessing
postprocessing  zustand  zundo  maath  leva (dev only)
tailwindcss @tailwindcss/vite  typescript  vite  @vitejs/plugin-react
```
**Verify versions at install time.** `@react-three/fiber` majors track React majors (v9 ↔ React 19), and drei's APIs move between majors. Pin them in `package.json` once it builds, and note the pinned set in the README.

---

## 13. Milestones

| # | Milestone | Done when | Est. |
| --- | --- | --- | --- |
| 0 | **Asset locked** | A CC0 or self-modelled glTF with 5 named material zones, meshopt-compressed, loads in three.js | 1–2 d |
| 1 | **Canvas + model + zones** | Product renders with environment lighting; dev zone-inspector logs material names on click | 1 d |
| 2 | **Colour swap** | Zustand store → `subscribe` → `material.color.set`. Swatches change the model with **zero** React re-renders in the profiler | 1 d |
| 3 | **Camera system** | 5 presets, damped transitions, interruptible, responsive framing, reduced-motion respected | 1–2 d |
| 4 | **Lighting system** | 4 environment presets, drag-handle key light, shadows fitted to bounds, contact shadows | 1–2 d |
| 5 | **Texture swap** | Texture cache with dedup, 4 finishes, procedural + image-based, correct colour spaces | 2 d |
| 6 | **UI shell** | Tailwind design tokens, desktop panel, mobile bottom sheet, view tabs, responsive at 360/768/1024/1440 | 2–3 d |
| 7 | **URL + persistence + undo** | Share link reproduces an exact build; localStorage restores; Cmd+Z works | 1 d |
| 8 | **Performance pass** | Demand mode, DPR clamp, PerformanceMonitor, lazy canvas. Before/after numbers recorded | 1–2 d |
| 9 | **Polish + custom shader** | Wear shader, bloom/vignette/grain, loading progress, micro-interactions | 2 d |
| 10 | **Verify + ship** | axe-core clean, Playwright screenshots at 4 widths × 2 themes, README writeup, deployed | 1–2 d |

Order matters: **milestones 2–5 before 6.** Prove the graphics layer works with ugly HTML controls, then make it pretty. Building the UI first means you're debugging Tailwind and WebGL simultaneously.

---

## 14. Verification

You already hold your portfolio to a verified bar (axe-core, real-browser renders, overflow checks). Same standard here:

- **Playwright** screenshots at 360 / 768 / 1024 / 1440 in light and dark. Confirm no overflow, no console errors.
- **WebGL context check** — confirm the canvas actually initialised (a headless screenshot of a blank canvas passes silently otherwise). Assert `renderer.info.render.calls > 0`.
- **Interaction test** — click a swatch, assert the store changed *and* the material's hex changed. That's the test that proves the architecture.
- **Frame-time probe** — run 300 frames with the camera orbiting, assert median frame time under budget.
- **axe-core** at desktop and mobile, both themes.
- **Real device** — at least one actual phone. `touch-action`, memory, and DPR behave differently there, and that's where a configurator usually breaks.

---

## 15. Risks and gotchas

| Risk | Impact | Mitigation |
| --- | --- | --- |
| **No suitable CC0 model with clean zones** | Blocks everything | Settle this in milestone 0. Fallback: model a stylised product yourself — arguably a better portfolio piece |
| **Shared material instances** across meshes | Colour bleeds between zones | Clone every material at load; registry keyed by zone |
| **Trademarked product** (Nike/Apple/Sony) | Legal + looks naive | CC0 or self-authored only. No brand marks anywhere |
| **`frameloop="demand"` freezes animations** | Camera transitions dead | `invalidate()` during transitions, or temporarily flip to `"always"` |
| **Colour space on normal/roughness maps** | Washed-out, wrong-looking materials | sRGB for albedo/emissive only; leave the rest linear |
| **Tone mapping shifts your palette** | Swatches "look wrong" | Accept it as lit interpretation; show a true-colour chip |
| **Texture memory blowup** | Mobile tab crash | 1024² mobile cap, KTX2, refcounted disposal |
| **Draco decoder path** | Silent model load failure in production | Self-host in `public/draco/`, test the production build — not just `dev` |
| **Demand mode + bloom** | Effects stop updating | Any effect needing a continuous pass requires `invalidate()` |
| **Bottom sheet drag swallowed by canvas** | Mobile UI unusable | Sheet must be a sibling of the canvas; test on a real device |
| **Scope creep into AR/checkout** | Never ships | §1 out-of-scope list is binding. Finish v1 first |

---

## 16. The README is part of the deliverable

For a graphics-programming portfolio piece, **the writeup is half the value.** A recruiter won't read your shader, but they'll read a README with numbers in it.

Structure it as:
1. **What it is** + live link + a 10-second GIF at the top
2. **The interesting problem** — "React re-renders the tree; the GPU wants imperative mutation. Reconciling those is the core of this project."
3. **Architecture** — the three-tier diagram, and *why* the boundary is where it is
4. **Performance** — a table of real measured numbers: idle GPU before/after demand mode, frame time at DPR 1/2/3, draw calls, bundle size, texture memory
5. **What I'd do differently** — honest retro. This section is the one that reads as senior.
6. **Setup** — exact commands, pinned versions

### Interview talking points this project buys you
- Why `frameloop="demand"` + `invalidate()` beats rendering at 60fps unconditionally
- Why materials live outside React state, and what breaks if they don't
- The difference between a React re-render and a GPU upload
- Colour space handling in PBR pipelines (sRGB vs linear, and what goes wrong)
- Injecting into three's shader chunks via `onBeforeCompile` instead of forking the material
- Frame-rate-independent damping vs fixed-duration tweens for interruptible camera work
- How you measured and hit a frame budget

Those seven answers are worth more than the app itself.

---

## 17. Variant: if you'd rather build a data visualizer

Same architecture, three substitutions:

| Layer | Configurator | Data visualizer |
| --- | --- | --- |
| Geometry | glTF product | Instanced bars / points / extruded map |
| Per-item state | Material colour | Data value → position, colour ramp, scale |
| Camera | Product view presets | Semantic zoom levels (overview → region → detail) |
| Interaction | Swatch click | Hover/select/filter, brush selection |

The transferable parts are identical: instancing for scale, demand-mode rendering, camera choreography, GPU-side colour mapping, and the state/GPU boundary. **A configurator is the safer bet for a generalist front-end role; a data visualizer is stronger for a data-heavy or analytics role.** If you want both, build the configurator first — the render layer is the harder half and it's fully reusable.

---

## 18. Immediate next steps

1. **Pick the product and lock the asset.** Everything waits on this.
2. `npm create vite@latest product-configurator -- --template react-ts`
3. Install the stack, get a grey box with an environment light rendering.
4. Build the zone inspector. Confirm you can name every material.
5. Then start milestone 2.

Do not build a single Tailwind component until the colour-swap architecture in milestone 2 is working and you've confirmed in the React profiler that changing a swatch causes **zero** component re-renders.
