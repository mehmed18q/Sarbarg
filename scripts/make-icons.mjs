/**
 * Draws the toolbar and store icons into extension/icons/: a letterhead ("sarbarg") on a rounded
 * tile, in color ("active": rules are applied) and in grey ("idle"). The same shapes as the logo
 * in popup/ui/icons.js, on a 32-unit grid.
 *
 *   node scripts/make-icons.mjs
 *
 * Shapes are sampled 8 × 8 times per pixel, so edges are smooth at every size.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { encodePng } from './lib/png.mjs';

const OUTPUT = new URL('../extension/icons/', import.meta.url);
const SAMPLES = 8;

const VARIANTS = {
  active: { tileTop: '#4f8ff7', tileBottom: '#1f5fd6', band: '#ffb224', lines: '#1f5fd6' },
  idle: { tileTop: '#9aa5b5', tileBottom: '#6b7687', band: '#c9d0da', lines: '#6b7687' },
};
const SIZES = { active: [16, 32, 48, 128], idle: [16, 32] };

/** Shapes in drawing order, in 32-unit coordinates. */
const shapes = (colors) => [
  { box: [0, 0, 32, 32], radius: 9, fill: (y) => mix(colors.tileTop, colors.tileBottom, y / 32) },
  { box: [8.5, 7, 23.5, 25], radius: 2.5, fill: () => hex('#ffffff') },
  { box: [8.5, 7, 23.5, 12], radius: 2.5, squareBottom: true, fill: () => hex(colors.band) },
  { box: [11.5, 15, 20.5, 17], radius: 1, fill: () => hex(colors.lines), opacity: 0.45 },
  { box: [11.5, 19, 17.5, 21], radius: 1, fill: () => hex(colors.lines), opacity: 0.45 },
];

for (const [variant, sizes] of Object.entries(SIZES)) {
  for (const size of sizes) {
    await mkdir(OUTPUT, { recursive: true });
    const file = join(OUTPUT.pathname, `${variant}-${size}.png`);
    await writeFile(file, encodePng(size, size, draw(size, shapes(VARIANTS[variant]))));
    console.log(`wrote ${file}`);
  }
}

function draw(size, layers) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const scale = 32 / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let color = [0, 0, 0, 0];
      for (const layer of layers) {
        const coverage = sampleCoverage(layer, px, py, scale);
        if (coverage === 0) continue;
        const [r, g, b] = layer.fill((py + 0.5) * scale);
        color = over([r, g, b, coverage * (layer.opacity ?? 1)], color);
      }
      pixels.set(
        color.map((channel, index) => (index < 3 ? channel : channel * 255)),
        (py * size + px) * 4
      );
    }
  }
  return pixels;
}

/** The share of the pixel covered by the shape, from SAMPLES × SAMPLES points. */
function sampleCoverage(layer, px, py, scale) {
  let inside = 0;
  for (let sy = 0; sy < SAMPLES; sy++) {
    for (let sx = 0; sx < SAMPLES; sx++) {
      const x = (px + (sx + 0.5) / SAMPLES) * scale;
      const y = (py + (sy + 0.5) / SAMPLES) * scale;
      if (insideRoundedBox(x, y, layer)) inside++;
    }
  }
  return inside / (SAMPLES * SAMPLES);
}

function insideRoundedBox(x, y, { box: [left, top, right, bottom], radius, squareBottom }) {
  if (x < left || x > right || y < top || y > bottom) return false;
  const nearestX = Math.min(Math.max(x, left + radius), right - radius);
  const cornerBottom = squareBottom ? bottom : bottom - radius;
  const nearestY = Math.min(Math.max(y, top + radius), cornerBottom);
  return (x - nearestX) ** 2 + (y - nearestY) ** 2 <= radius ** 2;
}

/** Porter-Duff "source over" with straight (non-premultiplied) alpha in 0..1. */
function over([sr, sg, sb, sa], [dr, dg, db, da]) {
  const alpha = sa + da * (1 - sa);
  if (alpha === 0) return [0, 0, 0, 0];
  const blend = (source, destination) => (source * sa + destination * da * (1 - sa)) / alpha;
  return [blend(sr, dr), blend(sg, dg), blend(sb, db), alpha];
}

function hex(value) {
  const number = Number.parseInt(value.slice(1), 16);
  return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
}

function mix(from, to, amount) {
  const [a, b] = [hex(from), hex(to)];
  return a.map((channel, index) => channel + (b[index] - channel) * amount);
}
