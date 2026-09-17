/**
 * End-to-end verification against a real browser and a real WebGL context.
 *
 * A screenshot of a blank canvas passes silently, so nothing here trusts the
 * DOM. Every claim is asserted against the live GPU objects exposed on
 * `window.__aura` — draw calls, material colours, program versions, and a
 * readback of the actual framebuffer pixels.
 *
 * Two of these checks are regressions for bugs that only a browser could catch
 * (see README): the background-integrity check and the per-view framing check.
 *
 * Usage: node scripts/verify.mjs   (with a server running on :4173)
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const BASE = process.env.VERIFY_URL ?? 'http://localhost:4173'
const here = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(here, '../verification')

const checks = []
const record = (name, pass, detail = '') => {
  checks.push({ name, pass, detail })
  console.log(`  [${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ` — ${detail}` : ''}`)
}

await mkdir(outDir, { recursive: true })

const browser = await chromium.launch({
  args: [
    // Headless Chromium needs SwiftShader explicitly enabled for WebGL.
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
  ],
})

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  // Headless Chromium reports prefers-color-scheme: light, which would make the
  // dark-theme assertions meaningless. Pin it.
  colorScheme: 'dark',
})

await context.addInitScript(() => {
  try {
    window.localStorage.setItem('aura:instrument', '1')
  } catch {
    /* ignore */
  }
})

const page = await context.newPage()
const consoleErrors = []
const pageErrors = []
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => pageErrors.push(String(error)))

/** Histogram of the *composited* canvas, via a real screenshot. */
async function canvasHistogram() {
  const shot = await page.locator('canvas').screenshot()
  return page.evaluate(async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context2d = canvas.getContext('2d')
    context2d.drawImage(image, 0, 0)
    const pixels = context2d.getImageData(0, 0, canvas.width, canvas.height).data
    const histogram = new Map()
    for (let i = 0; i < pixels.length; i += 4) {
      const key = `${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`
      histogram.set(key, (histogram.get(key) ?? 0) + 1)
    }
    const total = canvas.width * canvas.height
    const top = [...histogram.entries()].sort((a, b) => b[1] - a[1])[0]
    return { dominant: top[0], share: top[1] / total, distinct: histogram.size }
  }, shot.toString('base64'))
}

const settle = (ms) => page.waitForTimeout(ms)

console.log(`\nVerifying ${BASE}\n`)

await page.goto(BASE, { waitUntil: 'load' })

/* --- 1. A WebGL context exists at all ---------------------------------- */
let hasContext = true
try {
  await page.waitForFunction(() => Boolean(window.__aura), null, { timeout: 60000 })
} catch {
  hasContext = false
}
record('WebGL context created', hasContext, hasContext ? 'renderer exposed' : 'timed out')

if (!hasContext) {
  await writeFile(
    resolve(outDir, 'report.json'),
    JSON.stringify({ base: BASE, checks, consoleErrors, pageErrors }, null, 2),
  )
  await browser.close()
  process.exit(1)
}

/* --- 2. Every manifest zone is bound to a live material ---------------- */
try {
  await page.waitForFunction(() => window.__aura?.materialState().length === 5, null, {
    timeout: 60000,
  })
} catch {
  /* asserted below */
}
const zoneCount = await page.evaluate(() => window.__aura?.materialState().length ?? 0)
record('All 5 zones bound to materials', zoneCount === 5, `${zoneCount} of 5`)

/* --- 3. The scene is actually drawn, measured against the scene -------- */
const firstFrame = await page.evaluate(() => window.__aura.sampleFrame())
record(
  'Scene drawn (measured bypassing the composer)',
  firstFrame.drawCalls > 0 && firstFrame.triangles > 10000,
  `${firstFrame.drawCalls} calls · ${firstFrame.triangles.toLocaleString()} triangles`,
)
record(
  'Framebuffer is not a flat fill',
  firstFrame.distinctColors > 60 && firstFrame.litPixelRatio > 0.03,
  `${firstFrame.distinctColors} distinct colours · ${(firstFrame.litPixelRatio * 100).toFixed(1)}% lit`,
)

/* --- 4. Background integrity -------------------------------------------
 * Regression: with a post-processing composer mounted, drei's ContactShadows
 * rendered its plane at full opacity across the whole screen, showing its far
 * edge as a horizon line. The composited background must be one dominant
 * colour, not several competing bands.
 * ---------------------------------------------------------------------- */
await settle(2500)
const darkBackground = await canvasHistogram()
record(
  'Background is a single flat colour (dark)',
  darkBackground.share > 0.6,
  `dominant ${darkBackground.dominant} = ${(darkBackground.share * 100).toFixed(1)}% of frame`,
)

/* --- 5. Colour swap mutates the GPU object, not the React tree --------- */
// Warm up first so the undo-stack transition (canUndo false → true) doesn't
// register as a re-render caused by the second click.
await page.getByRole('radio', { name: 'Sage' }).first().click()
await settle(300)

const countsBeforeReset = await page.evaluate(() => window.__aura.renderCounts())
record(
  'Render instrumentation is live',
  (countsBeforeReset.ViewTabs ?? 0) > 0,
  `ViewTabs rendered ${countsBeforeReset.ViewTabs ?? 0}× before reset`,
)

const before = await page.evaluate(() => window.__aura.materialState('shell')[0])
const pixelsBefore = await page.evaluate(() => window.__aura.sampleFrame())
await page.evaluate(() => window.__aura.resetRenderCounts())

await page.getByRole('radio', { name: 'Oxblood' }).first().click()
await settle(400)

const after = await page.evaluate(() => window.__aura.materialState('shell')[0])
const pixelsAfter = await page.evaluate(() => window.__aura.sampleFrame())
const countsAfter = await page.evaluate(() => window.__aura.renderCounts())

record(
  'Swatch click mutates the material',
  before.color !== after.color,
  `${before.color} → ${after.color}`,
)
record(
  'Colour change reaches the screen',
  pixelsBefore.pixelHash !== pixelsAfter.pixelHash,
  `framebuffer ${pixelsBefore.pixelHash} → ${pixelsAfter.pixelHash}`,
)
record(
  'Colour-only edit causes no shader recompile',
  before.programVersion === after.programVersion,
  `material.version ${before.programVersion} → ${after.programVersion}`,
)
record(
  'ViewTabs did not re-render on a colour change',
  (countsAfter.ViewTabs ?? 0) === 0,
  `renderCounts after change: ${JSON.stringify(countsAfter)}`,
)

/* --- 6. Finish swap changes PBR scalars and map presence --------------- */
await page.getByRole('radio', { name: /Brushed metal/ }).first().click()
await settle(400)
const finished = await page.evaluate(() => window.__aura.materialState('shell')[0])
record(
  'Finish swap changes metalness and roughness map',
  finished.metalness > after.metalness && finished.roughnessMap !== after.roughnessMap,
  `metalness ${after.metalness} → ${finished.metalness} · roughnessMap ${after.roughnessMap} → ${finished.roughnessMap}`,
)

/* --- 7. Camera transitions actually move the camera -------------------- */
const cameraBefore = await page.evaluate(() => window.__aura.camera.position.toArray())
await page.getByRole('radio', { name: 'Profile' }).click()
await settle(1800)
const cameraAfter = await page.evaluate(() => window.__aura.camera.position.toArray())
record(
  'Camera transition moves the camera',
  cameraBefore.some((value, index) => Math.abs(value - cameraAfter[index]) > 0.2),
  `[${cameraBefore.map((n) => n.toFixed(2))}] → [${cameraAfter.map((n) => n.toFixed(2))}]`,
)

/* --- 8. Every view keeps the product in frame --------------------------
 * Regression: the framing solver originally fitted half-extents at the target
 * plane — an orthographic assumption applied to a perspective camera — so the
 * nearer earcup projected ~26% larger than predicted and fell off the bottom
 * of the Profile and Detail views.
 *
 * Detail is excluded from the strict check because a close-up is *supposed* to
 * fill the frame; it gets its own assertion instead.
 * ---------------------------------------------------------------------- */
const framedViews = []
for (const [width, height] of [
  [1440, 900],
  [390, 844],
]) {
  await page.setViewportSize({ width, height })
  await settle(1400)
  for (const name of ['Hero', 'Front', 'Profile', 'Top']) {
    await page.getByRole('radio', { name }).click()
    await settle(2200)
    const sample = await page.evaluate(() => window.__aura.sampleFrame())
    const { bounds } = sample
    const inside =
      bounds.minX > 0.01 && bounds.minY > 0.01 && bounds.maxX < 0.99 && bounds.maxY < 0.99
    framedViews.push({ view: name, viewport: `${width}x${height}`, inside, bounds })
    record(
      `${name} framed at ${width}×${height}`,
      inside,
      `x[${bounds.minX.toFixed(3)},${bounds.maxX.toFixed(3)}] y[${bounds.minY.toFixed(3)},${bounds.maxY.toFixed(3)}]`,
    )
  }
}

await page.getByRole('radio', { name: 'Detail' }).click()
await settle(2200)
const detailFrame = await page.evaluate(() => window.__aura.sampleFrame())
record(
  'Detail view is a genuine close-up',
  detailFrame.litPixelRatio > 0.06,
  `${(detailFrame.litPixelRatio * 100).toFixed(1)}% of frame covered`,
)

/* --- 9. Idle costs nothing --------------------------------------------
 * The headline performance claim. `frameloop="demand"` means the scene should
 * only render when something asks it to, so a settled page must produce zero
 * gl.render() calls.
 *
 * This waits for genuine quiet rather than sleeping a fixed amount: the
 * preceding section changes the viewport and clicks through every view, so the
 * page is still settling when we arrive. Polling for a one-second window with
 * no renders is the honest way to ask "is it idle yet".
 * ---------------------------------------------------------------------- */
let quiet = false
let quietAttempts = 0
for (let attempt = 0; attempt < 20; attempt++) {
  quietAttempts = attempt + 1
  const probeStart = await page.evaluate(() => window.__aura.renderFrameCount())
  await settle(1000)
  const probeEnd = await page.evaluate(() => window.__aura.renderFrameCount())
  if (probeEnd - probeStart === 0) {
    quiet = true
    break
  }
}
record(
  'Page reaches a genuinely idle state',
  quiet,
  quiet ? `quiet after ${quietAttempts}s of polling` : 'still rendering after 20s',
)

const settledFrameloop = await page.evaluate(() => window.__aura.frameloop())
record(
  'Render loop is in demand mode',
  settledFrameloop === 'demand',
  `frameloop = ${settledFrameloop}`,
)

const idleStart = await page.evaluate(() => window.__aura.renderFrameCount())
await settle(5000)
const idleEnd = await page.evaluate(() => window.__aura.renderFrameCount())
record(
  'Zero renders while idle (5s)',
  idleEnd - idleStart === 0,
  `${idleEnd - idleStart} gl.render() calls while nothing changed`,
)

/* --- 10. URL stays in sync -------------------------------------------- */
const search = await page.evaluate(() => window.location.search)
record('Config serialised into the URL', /[?&]z=[0-9a-f]{6}-/.test(search), search.slice(0, 68))

/* --- Screenshots ------------------------------------------------------ */
const shot = async (name, width, height) => {
  await page.setViewportSize({ width, height })
  await settle(1200)
  await page.screenshot({ path: resolve(outDir, `${name}.png`) })
}

await page.getByRole('radio', { name: 'Hero' }).click()
await settle(2400)
await shot('desktop-dark-1440', 1440, 900)
await shot('tablet-dark-900', 900, 1000)
await shot('mobile-dark-390', 390, 844)

const themeButton = page.getByRole('button', { name: /Switch to (light|dark) theme/ })
await page.setViewportSize({ width: 1440, height: 900 })
await themeButton.click()
await settle(1800)

const isLight = await page.evaluate(() =>
  document.documentElement.classList.contains('theme-light'),
)
record('Theme toggle switches to light', isLight, `html class theme-light = ${isLight}`)

const lightBackground = await canvasHistogram()
record(
  'Background is a single flat colour (light)',
  lightBackground.share > 0.6,
  `dominant ${lightBackground.dominant} = ${(lightBackground.share * 100).toFixed(1)}% of frame`,
)

await shot('desktop-light-1440', 1440, 900)
await shot('mobile-light-390', 390, 844)

/* --- Console health --------------------------------------------------- */
record('No uncaught page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
record(
  'No console errors',
  consoleErrors.length === 0,
  consoleErrors.slice(0, 2).join(' | ').slice(0, 150),
)

const finalFrame = await page.evaluate(() => window.__aura.sampleFrame())
record(
  'Still rendering after the full pass',
  finalFrame.drawCalls > 0 && finalFrame.triangles > 10000,
  `${finalFrame.drawCalls} calls · ${finalFrame.triangles.toLocaleString()} triangles`,
)

await browser.close()

const failed = checks.filter((check) => !check.pass)
await writeFile(
  resolve(outDir, 'report.json'),
  JSON.stringify(
    {
      base: BASE,
      checks,
      frames: { first: firstFrame, afterColorChange: pixelsAfter, final: finalFrame },
      background: { dark: darkBackground, light: lightBackground },
      framedViews,
      consoleErrors,
      pageErrors,
    },
    null,
    2,
  ),
)

console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`)
console.log('Screenshots and report written to verification/\n')
process.exit(failed.length === 0 ? 0 : 1)
