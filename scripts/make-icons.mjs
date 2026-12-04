// Generates the PWA icons (a pastel ruler mark) without any image dependency.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const BG = [237, 233, 254] // violet-100
const INK = [109, 40, 217] // violet-700
const TICK = [251, 207, 232] // pink-200

function crc32(buf) {
  let c, crc = ~0
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return ~crc >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function png(size) {
  const px = Buffer.alloc(size * size * 3)
  const rect = (x0, y0, x1, y1, [r, g, b]) => {
    for (let y = Math.round(y0 * size); y < Math.round(y1 * size); y++)
      for (let x = Math.round(x0 * size); x < Math.round(x1 * size); x++) px.set([r, g, b], (y * size + x) * 3)
  }
  rect(0, 0, 1, 1, BG)
  rect(0.38, 0.2, 0.62, 0.8, INK) // ruler body
  for (let i = 0; i < 5; i++) { // graduation marks
    const y = 0.27 + i * 0.115
    rect(0.38, y, i % 2 ? 0.48 : 0.53, y + 0.03, TICK)
  }
  const raw = Buffer.alloc((size * 3 + 1) * size)
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

for (const [name, size] of [['pwa-192.png', 192], ['pwa-512.png', 512], ['apple-touch-icon.png', 180]])
  writeFileSync(new URL(`../public/${name}`, import.meta.url), png(size))

const ticks = Array.from({ length: 5 }, (_, i) =>
  `<rect x="38" y="${27 + i * 11.5}" width="${i % 2 ? 10 : 15}" height="3" fill="#fbcfe8"/>`).join('')
writeFileSync(new URL('../public/icon.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#ede9fe"/><rect x="38" y="20" width="24" height="60" rx="4" fill="#6d28d9"/>${ticks}</svg>\n`)
console.log('icons written')
