// Generates the hd (1920x1080) and mobile (portrait crop) hero variants from public/hero/xl.
// Usage: node scripts/build-hero-frames.mjs [--src public/hero/xl] [--ext webp] [--q 82] [--focal 0.6]
// Requires ffmpeg on PATH. Frames must be named frame-0001.<ext>, frame-0002.<ext>, ...
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1];
}
const src = args.src || 'public/hero/xl';
const ext = args.ext || 'webp';
const quality = args.q || '82';
const focal = parseFloat(args.focal || '0.6');
const root = path.dirname(src);

const frames = readdirSync(src).filter((f) => f.endsWith(`.${ext}`)).sort();
if (!frames.length) {
  console.error(`No .${ext} frames found in ${src}`);
  process.exit(1);
}

const probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(src, frames[0])], { encoding: 'utf8' });
const [w, h] = probe.stdout.trim().split(',').map(Number);
console.log(`Source: ${frames.length} frames, ${w}x${h}`);

const mobileW = Math.round((h * 9) / 16 / 2) * 2;
const cropX = Math.round((w - mobileW) * focal);
const variants = {
  hd: 'scale=1920:-2:flags=lanczos',
  mobile: `crop=${mobileW}:${h}:${cropX}:0`,
};

for (const [name, vf] of Object.entries(variants)) {
  const out = path.join(root, name);
  mkdirSync(out, { recursive: true });
  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-loglevel', 'error', '-y', '-start_number', '1', '-i', path.join(src, `frame-%04d.${ext}`), '-vf', vf, '-q:v', quality, path.join(out, `frame-%04d.${ext}`)],
    { stdio: 'inherit' }
  );
  if (r.status !== 0) process.exit(r.status || 1);
  console.log(`Wrote ${name}`);
}
