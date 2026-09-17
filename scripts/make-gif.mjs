/**
 * Records a scripted pass over the configurator and encodes it to a GIF.
 *
 * Two things shaped this:
 *
 * 1. Playwright's bundled ffmpeg is a stripped build (`--disable-everything`,
 *    only scale/crop/pad filters, only the image2 and webm muxers). No `fps`,
 *    no `palettegen`, no GIF muxer, no rawvideo muxer. So it does the one thing
 *    it can — decode the webm to PNG frames — and gifenc plus pngjs do the
 *    rest. That beats pulling in a full ~80 MB ffmpeg build for a demo asset.
 * 2. The recording covers the whole session, and neither end is at a
 *    predictable time. `-ss` measured from page creation lands in the wrong
 *    place, and `-sseof` from the end assumes the video stops exactly when the
 *    context closes. Both were tried and both were off by seconds. So the trim
 *    is decided by looking at the frames: the loading overlay is a near-black
 *    screen with a little text, and the first frame with real content in it
 *    starts the clip.
 *
 * Usage:
 *   node scripts/make-gif.mjs
 *   GIF_URL=http://localhost:4173 node scripts/make-gif.mjs
 *   KEEP_TMP=1 node scripts/make-gif.mjs     # leave the PNGs for inspection
 */
import { execFile } from 'node:child_process'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import gifenc from 'gifenc'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'

// gifenc ships CommonJS, so the named exports come off the default.
const { GIFEncoder, applyPalette, quantize } = gifenc
const run = promisify(execFile)

const BASE = process.env.GIF_URL ?? 'https://product-configurator-joshuwa1.vercel.app'
const FFMPEG =
  process.env.FFMPEG ??
  join(process.env.LOCALAPPDATA ?? '', 'ms-playwright', 'ffmpeg-1011', 'ffmpeg-win64.exe')

const here = dirname(fileURLToPath(import.meta.url))
const tmpDir = resolve(here, '../.gif-tmp')
const framesDir = join(tmpDir, 'frames')
const outFile = process.env.GIF_OUT
  ? resolve(process.env.GIF_OUT)
  : resolve(here, '../demo.gif')

const WIDTH = Number(process.env.GIF_WIDTH ?? 640)
const HEIGHT = Math.round((WIDTH * 9) / 16 / 2) * 2
const COLORS = Number(process.env.GIF_COLORS ?? 176)
const SOURCE_FPS = 25 // Playwright's capture rate
/** 3 -> ~8.3fps. After width, this is the main size lever. */
const KEEP_EVERY = Number(process.env.GIF_EVERY ?? 3)
const DELAY_MS = Math.round((1000 * KEEP_EVERY) / SOURCE_FPS)
/** Hard cap so an unexpectedly long sequence can't produce a 10 MB GIF. */
const MAX_FRAMES = Number(process.env.GIF_MAX_FRAMES ?? 110)
/** The overlay is ~0.5% lit; anything with the product in it is above 10%. */


/**
 * Recording viewport. Kept just above the 1024px `lg` breakpoint so the desktop
 * panel is what's on screen, and no larger than it needs to be: this runs on
 * SwiftShader, where every extra pixel slows the page enough that Playwright's
 * own clicks start taking seconds instead of milliseconds.
 */
const VIEW_WIDTH = Number(process.env.GIF_VIEW_WIDTH ?? 1120)
const VIEW_HEIGHT = Math.round((VIEW_WIDTH * 9) / 16 / 2) * 2

const hold = (page, ms) => page.waitForTimeout(ms)

/**
 * Share of pixels that are actually coloured, sampling every 16th.
 *
 * This is the signal for "has the clip started", and it's saturation rather
 * than brightness on purpose. The loading overlay is a near-black screen with
 * a little white text and a thin orange bar: about 0.1% saturated. The product
 * against the dark background is 3.5%+. That's a 30x gap, so a threshold sits
 * comfortably between them. Brightness doesn't separate them nearly as well,
 * and it varies across the clip (the Detail view is brighter than the Hero
 * view, and the light theme at the end is brighter still), which makes any
 * brightness threshold fragile.
 */
function saturatedRatio(png) {
  const d = png.data
  let saturated = 0
  let sampled = 0
  for (let i = 0; i < d.length; i += 64) {
    const r = d[i] ?? 0
    const g = d[i + 1] ?? 0
    const b = d[i + 2] ?? 0
    const max = Math.max(r, g, b)
    if (max - Math.min(r, g, b) > 60 && max > 90) saturated += 1
    sampled += 1
  }
  return sampled === 0 ? 0 : saturated / sampled
}

/** Anything above this has the product in it. */
const CONTENT_THRESHOLD = 0.01

/**
 * The overlay fades over 500ms rather than cutting, so the product is already
 * showing through it for ~12 frames before the text is gone. Detection finds
 * the first of those; this skips past the rest so the clip doesn't open on a
 * ghost of the loading screen.
 */
const FADE_SKIP_FRAMES = 26

async function record() {
  await rm(tmpDir, { recursive: true, force: true })
  await mkdir(framesDir, { recursive: true })

  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  })
  const context = await browser.newContext({
    viewport: { width: VIEW_WIDTH, height: VIEW_HEIGHT },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    recordVideo: { dir: tmpDir, size: { width: VIEW_WIDTH, height: VIEW_HEIGHT } },
  })

  const page = await context.newPage()
  console.log(`recording ${BASE}`)

  await page.goto(BASE, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__aura?.materialState().length === 5, null, {
    timeout: 90000,
  })
  // The overlay fades out well after the materials register, so wait it out
  // rather than trying to cut around it later.
  await hold(page, 4200)

  const swatch = async (name, wait = 520) => {
    await page.getByRole('radio', { name }).first().click()
    await hold(page, wait)
  }
  const view = async (name, wait = 1400) => {
    await page.getByRole('radio', { name }).click()
    await hold(page, wait)
  }

  // Four beats. Every second of wall clock is roughly 250 KB of GIF, and steps
  // that follow heavy rendering cost seconds rather than milliseconds, because
  // the page is busy rasterising while Playwright waits.
  await swatch('Sand')
  await swatch('Citrus')
  await page.getByRole('radio', { name: /Brushed metal/ }).first().click()
  await hold(page, 620)

  await view('Detail', 1400)

  await page.getByRole('button', { name: /Switch to light theme/ }).click()
  await hold(page, 1200)

  await context.close()
  await browser.close()

  const files = await readdir(tmpDir)
  const webm = files.find((f) => f.endsWith('.webm'))
  if (!webm) throw new Error(`no video produced in ${tmpDir}`)
  return join(tmpDir, webm)
}

const input = await record()

// ffmpeg's only useful trick here: webm in, PNG sequence out. No trimming at
// this stage; that's decided from the frames themselves below.
await run(FFMPEG, [
  '-y',
  '-i', input,
  '-vf', `scale=${WIDTH}:${HEIGHT}`,
  '-f', 'image2',
  join(framesDir, '%04d.png'),
])

const files = (await readdir(framesDir)).filter((f) => f.endsWith('.png')).sort()

// Pass 1: find the first frame with the product actually on screen.
let detected = 0
for (let i = 0; i < files.length; i += 1) {
  const png = PNG.sync.read(await readFile(join(framesDir, files[i])))
  if (saturatedRatio(png) > CONTENT_THRESHOLD) {
    detected = i
    break
  }
}
const start = Math.min(detected + FADE_SKIP_FRAMES, Math.max(0, files.length - 1))
console.log(`clip starts at frame ${start + 1} of ${files.length} (content from ${detected + 1})`)

// Pass 2: decode just the frames we keep, sampling the first stretch for the
// palette. One palette for the whole clip — per-frame palettes band badly over
// the dark background and the product gradients.
const keptIndexes = []
for (let i = start; i < files.length && keptIndexes.length < MAX_FRAMES; i += KEEP_EVERY) {
  keptIndexes.push(i)
}

const paletteSample = []
const kept = []
for (const i of keptIndexes) {
  const png = PNG.sync.read(await readFile(join(framesDir, files[i])))
  kept.push(png.data)
  if (paletteSample.length < 20) paletteSample.push(png.data)
}

if (kept.length === 0) throw new Error('no frames to encode')
const palette = quantize(Buffer.concat(paletteSample), COLORS)

const encoder = GIFEncoder()
for (const frame of kept) {
  encoder.writeFrame(applyPalette(frame, palette), WIDTH, HEIGHT, {
    palette,
    delay: DELAY_MS,
  })
}
encoder.finish()
await writeFile(outFile, encoder.bytes())

const { size } = await stat(outFile)
console.log(`wrote ${outFile}`)
console.log(
  `  ${WIDTH}x${HEIGHT}, ${kept.length} frames at ${(1000 / DELAY_MS).toFixed(1)}fps, ` +
    `${(kept.length * DELAY_MS / 1000).toFixed(1)}s, ${(size / 1024 / 1024).toFixed(2)} MB`,
)

if (process.env.KEEP_TMP) console.log(`kept frames in ${framesDir}`)
else await rm(tmpDir, { recursive: true, force: true })
