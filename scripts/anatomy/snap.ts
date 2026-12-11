/**
 * Zoomed PNG snapshots of an anatomy SVG for close inspection (same colours as
 * scripts/preview-figures.ts: one hue per muscle, labels at data-anchor).
 *
 *   npx tsx scripts/anatomy/snap.ts body-front [x y w h] [--deep] [--plain] [--px=1200]
 *
 * Output: .preview/anatomy-zoom/<file>-<x>-<y>[-deep].png
 */
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './build';

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const pos = args.filter((a) => !a.startsWith('--'));
const name = pos[0];
const crop = pos.slice(1, 5).map(Number);
const deep = flags.includes('--deep');
const plain = flags.includes('--plain');
const px = Number(flags.find((f) => f.startsWith('--px='))?.split('=')[1] ?? 1200);

async function main() {
  const file = join(ROOT, 'data', 'anatomy', `${name}.svg`);
  let svg = readFileSync(file, 'utf8');
  const vb = svg.match(/viewBox="([^"]+)"/)![1].split(/\s+/).map(Number);
  const [x, y, w, h] = crop.length === 4 ? crop : vb;
  svg = svg.replace(/viewBox="[^"]+"/, `viewBox="${x} ${y} ${w} ${h}"`);
  const muscles = JSON.parse(readFileSync(join(ROOT, 'data', 'muscles.json'), 'utf8')) as { id: string; commonName: string }[];
  const colors = plain
    ? ''
    : muscles
        .map((m, i) => `[data-muscle="${m.id}"] :is(path,polygon,ellipse,circle,rect){fill:hsl(${((i * 137.508) % 360).toFixed(0)} 60% 52%);fill-opacity:.85}`)
        .join('\n');
  const names = Object.fromEntries(muscles.map((m) => [m.id, m.commonName]));
  const height = Math.round((px * h) / w);
  const html = `<!doctype html><html><head><style>
    body{margin:0;background:#12151b}
    svg{width:${px}px;height:${height}px;display:block}
    ${colors}
    [data-layer="silhouette"] :is(path,polygon,ellipse,circle,rect){fill:#2a2f38;stroke:#4a5260}
    [data-layer="deep"],[data-layer="deep-details"]{display:${deep ? 'inline' : 'none'}}
    ${deep ? '[data-layer="superficial"]{opacity:.22}' : ''}
    [data-layer="deep"] [data-muscle] :is(path,polygon,ellipse,circle,rect){stroke:#fff;stroke-dasharray:4 3;stroke-width:1.2}
    .lbl{font:600 ${(9 * w) / px * 1.6}px system-ui;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:${(2.5 * w) / px * 1.6}px}
  </style></head><body>${svg}<script>
    const names=${JSON.stringify(names)};
    const svg=document.querySelector('svg');
    const label=(x,y,text)=>{
      const t=document.createElementNS('http://www.w3.org/2000/svg','text');
      t.setAttribute('x',x+1.5); t.setAttribute('y',y+1.5); t.setAttribute('class','lbl'); t.textContent=text; svg.appendChild(t);
      const c=document.createElementNS('http://www.w3.org/2000/svg','circle'); c.setAttribute('cx',x); c.setAttribute('cy',y); c.setAttribute('r',${(2 * w) / px * 1.6}); c.setAttribute('fill','#fff'); svg.appendChild(c);
    };
    const pending=[];
    for (const g of document.querySelectorAll('[data-muscle]')) {
      const deepG=/deep/.test(g.closest('[data-layer]').getAttribute('data-layer'));
      if (deepG !== ${deep}) continue;
      if (g.hasAttribute('data-anchor')) {
        const [x,y]=g.getAttribute('data-anchor').split(',').map(Number);
        pending.push([x,y,names[g.dataset.muscle]]);
      } else if (${!plain}) {
        // body maps: label every shape at its bounding-box centre
        for (const s of g.querySelectorAll('path,polygon,ellipse,circle,rect')) {
          const b=s.getBBox(); pending.push([b.x+b.width/2,b.y+b.height/2,names[g.dataset.muscle]]);
        }
      }
    }
    for (const p of pending) label(...p);
  </script></body></html>`;
  const browser = await chromium.launch(process.env.CI ? {} : { channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: px, height }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  mkdirSync(join(ROOT, '.preview', 'anatomy-zoom'), { recursive: true });
  const out = join(ROOT, '.preview', 'anatomy-zoom', `${name}-${x}-${y}${deep ? '-deep' : ''}${plain ? '-plain' : ''}.png`);
  await page.screenshot({ path: out });
  await browser.close();
  console.log('wrote', out);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
