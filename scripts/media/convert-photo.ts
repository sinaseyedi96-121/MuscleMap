/**
 * Converts a downloaded original into data/photos/<exercise-id>/<name>.webp: optional crop, at most
 * 1200 px wide, WebP quality about 78 (lowered in steps only if needed to stay under 250 KB), EXIF
 * orientation applied and all metadata stripped.
 *
 * Usage:
 *   npx tsx scripts/media/convert-photo.ts <original> <exercise-id>/<name>.webp [--crop=left,top,width,height]
 * The crop is given in fractions (0..1) of the upright original, e.g. --crop=0.1,0,0.8,1.
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const MAX_WIDTH = 1200;
const MAX_BYTES = 250_000; // the media brief asks for under 250 KB (the validator only warns above 350 KB)

async function main(): Promise<void> {
  const [input, target, ...opts] = process.argv.slice(2);
  if (!input || !target || !/^[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(target)) {
    throw new Error('usage: convert-photo.ts <original> <exercise-id>/<name>.webp [--crop=l,t,w,h]');
  }
  const cropArg = opts.find((o) => o.startsWith('--crop='));
  const crop = cropArg ? cropArg.slice(7).split(',').map(Number) : null;
  if (crop && (crop.length !== 4 || crop.some((v) => !(v >= 0 && v <= 1)))) throw new Error('--crop needs four fractions 0..1');

  // Decode once to raw pixels with the EXIF orientation applied, so crop fractions refer to the upright
  // picture and nothing is encoded lossily twice.
  const upright = await sharp(input, { failOn: 'error' }).rotate().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels } = upright.info;
  let img = sharp(upright.data, { raw: { width: W, height: H, channels } });
  if (crop) {
    const left = Math.round(crop[0] * W);
    const top = Math.round(crop[1] * H);
    img = img.extract({ left, top, width: Math.min(W - left, Math.round(crop[2] * W)), height: Math.min(H - top, Math.round(crop[3] * H)) });
  }
  img = img.resize({ width: MAX_WIDTH, withoutEnlargement: true });

  const out = path.join('data', 'photos', target);
  for (let q = 78; q >= 50; q -= 4) {
    const { data, info } = await img.clone().webp({ quality: q, effort: 6 }).toBuffer({ resolveWithObject: true });
    if (data.length <= MAX_BYTES) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, data);
      console.log(`${out}: ${info.width}x${info.height}, ${(data.length / 1024).toFixed(0)} KB, quality ${q} (from ${W}x${H})`);
      return;
    }
  }
  throw new Error(`${target}: still over 250 KB at quality 50`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
