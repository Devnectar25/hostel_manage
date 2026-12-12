// Copies the face models the browser needs (detector, mesh, iris) from the installed package into public/models/face,
// so they are served by this site and never fetched from a CDN. Runs before `npm run dev` and `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const from = path.join(path.dirname(require.resolve('@vladmandic/human')), '..', 'models');
const to = new URL('../public/models/face/', import.meta.url);
fs.mkdirSync(to, { recursive: true });
for (const name of ['blazeface', 'facemesh', 'iris']) {
  for (const ext of ['json', 'bin']) fs.copyFileSync(path.join(from, `${name}.${ext}`), new URL(`${name}.${ext}`, to));
}
console.log('face models ready in public/models/face');
