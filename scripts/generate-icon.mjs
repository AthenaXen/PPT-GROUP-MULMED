import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

const rootDir = resolve(import.meta.dirname, '..')
const buildDir = join(rootDir, 'build')
mkdirSync(buildDir, { recursive: true })

// Pure-Node CRC32 & PNG encoder (zero external image dependencies)
const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  crcTable[n] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1)
    raw[rowStart] = 0 // filter None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4)
  }

  const idat = deflateSync(raw, { level: 9 })
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function sdfRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r
  const dy = Math.abs(py - cy) - hh + r
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
  const inside = Math.min(Math.max(dx, dy), 0)
  return outside + inside - r
}

function blend(dst, r, g, b, a) {
  const alpha = Math.max(0, Math.min(1, a))
  const inv = 1 - alpha
  dst[0] = Math.round(r * alpha + dst[0] * inv)
  dst[1] = Math.round(g * alpha + dst[1] * inv)
  dst[2] = Math.round(b * alpha + dst[2] * inv)
  dst[3] = Math.round((alpha + (dst[3] / 255) * inv) * 255)
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const aa = 1.4 / size

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size
      const v = (y + 0.5) / size

      const pixel = [0, 0, 0, 0]

      // 1. Rounded square dark-navy-to-vivid-blue base
      const bgDist = sdfRoundedRect(u, v, 0.5, 0.5, 0.46, 0.46, 0.19)
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - bgDist / aa))
      if (bgAlpha > 0) {
        const t = Math.max(0, Math.min(1, u * 0.4 + v * 0.8))
        const r = Math.round(15 * (1 - t) + 29 * t) // #0f172a -> #1d4ed8
        const g = Math.round(30 * (1 - t) + 78 * t)
        const b = Math.round(68 * (1 - t) + 216 * t)
        blend(pixel, r, g, b, bgAlpha)
      }

      // 2. Subtle blue inner border glow
      if (bgAlpha > 0) {
        const ring = Math.abs(bgDist + 0.022) - 0.012
        const ringAlpha = Math.max(0, Math.min(1, 0.5 - ring / aa)) * 0.35
        if (ringAlpha > 0) blend(pixel, 96, 165, 250, ringAlpha)
      }

      // 3. Presentation screen outline in crisp white/light-blue
      const screenOuter = sdfRoundedRect(u, v, 0.5, 0.45, 0.30, 0.21, 0.055)
      const screenInner = sdfRoundedRect(u, v, 0.5, 0.45, 0.245, 0.155, 0.028)

      // Dark navy screen interior
      const innerAlpha = Math.max(0, Math.min(1, 0.5 - screenInner / aa))
      if (innerAlpha > 0) {
        blend(pixel, 9, 13, 22, innerAlpha * 0.92)
      }

      // Highlighter Green (#bef264 / #a3e635) screen frame
      const frameDist = Math.max(screenOuter, -screenInner)
      const frameAlpha = Math.max(0, Math.min(1, 0.5 - frameDist / aa))
      if (frameAlpha > 0) {
        blend(pixel, 163, 230, 53, frameAlpha) // Neon Highlighter Green
      }

      // 4. Stand stem + base in Highlighter Green
      const stemDist = sdfRoundedRect(u, v, 0.5, 0.70, 0.032, 0.055, 0.015)
      const baseDist = sdfRoundedRect(u, v, 0.5, 0.76, 0.14, 0.028, 0.018)
      const standAlpha = Math.max(0, Math.min(1, 0.5 - Math.min(stemDist, baseDist) / aa))
      if (standAlpha > 0) {
        blend(pixel, 190, 242, 100, standAlpha)
      }

      // 5. Play / Present triangle inside screen in bright Highlighter Green
      const tx = (u - 0.445) / 0.145
      const ty = (v - 0.45) / 0.105
      if (tx >= -0.05 && tx <= 1.05 && Math.abs(ty) <= 1.05) {
        const edgeLeft = -tx
        const edgeTop = (ty + tx - 1) / Math.SQRT2
        const edgeBot = (-ty + tx - 1) / Math.SQRT2
        const triDist = Math.max(edgeLeft, edgeTop, edgeBot) * 0.11
        const triAlpha = Math.max(0, Math.min(1, 0.5 - triDist / aa))
        if (triAlpha > 0) {
          blend(pixel, 190, 242, 100, triAlpha)
        }
      }

      const idx = (y * size + x) * 4
      rgba[idx] = pixel[0]
      rgba[idx + 1] = pixel[1]
      rgba[idx + 2] = pixel[2]
      rgba[idx + 3] = pixel[3]
    }
  }

  return encodePng(size, size, rgba)
}

function buildIco(entries) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // ICO type
  header.writeUInt16LE(entries.length, 4)

  const dirEntries = []
  let offset = 6 + entries.length * 16

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16)
    entry[0] = size >= 256 ? 0 : size
    entry[1] = size >= 256 ? 0 : size
    entry[2] = 0
    entry[3] = 0
    entry.writeUInt16LE(1, 4) // color planes
    entry.writeUInt16LE(32, 6) // bpp
    entry.writeUInt32LE(png.length, 8)
    entry.writeUInt32LE(offset, 12)
    dirEntries.push(entry)
    offset += png.length
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)])
}

const sizes = [16, 32, 48, 64, 128, 256]
const rendered = sizes.map((size) => ({ size, png: renderIcon(size) }))
const ico = buildIco(rendered)

writeFileSync(join(buildDir, 'icon.ico'), ico)
writeFileSync(join(buildDir, 'icon.png'), rendered[rendered.length - 1].png)
console.log(`[icon] Generated build/icon.ico (${ico.length} bytes) & build/icon.png`)
