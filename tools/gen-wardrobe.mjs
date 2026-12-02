import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const root = 'C:/Users/Mykola.Zubekhin/Documents/GitHub/furniture-editor';
await build({ entryPoints: [root + '/src/export/viyarProject/index.ts'], bundle: true, format: 'esm', platform: 'node', outfile: './w-idx.mjs', loader: { '.ts': 'ts' } });
await build({ entryPoints: [root + '/src/model/buildPanels.ts'], bundle: true, format: 'esm', platform: 'node', outfile: './w-bp.mjs', loader: { '.ts': 'ts' } });
const { buildBoardXml, buildBackXml, encryptProject } = await import(pathToFileURL(process.cwd() + '/w-idx.mjs').href);
const { buildPanels } = await import(pathToFileURL(process.cwd() + '/w-bp.mjs').href);
const sjcl = (await import('sjcl')).default;
sjcl.random.addEntropy(Array.from({ length: 32 }, (_, i) => (i * 2654435761) >>> 0), 1024, 's');

const params = {
  width: 1000, height: 2000, depth: 560, panelThickness: 18, backThickness: 3,
  sections: [
    { width: 0.85, shelfHeights: [600, 1050, 1500], rail: true },
    { width: 1.15, shelfHeights: [1550], rail: false },
  ],
  doors: true, doorGap: 3, boxConnector: 'minifix', shelfConnector: 'minifix', materialArticle: '18073', backMaterialArticle: '18073', drilling: true,
};

const panels = buildPanels(params);
const board = buildBoardXml(panels, params);
fs.writeFileSync('./wardrobe-board.xml', board, 'utf8');
fs.writeFileSync(root + '/samples/wardrobe-board.project', encryptProject(board), 'utf8');
fs.writeFileSync(root + '/samples/wardrobe-back.project', encryptProject(buildBackXml(panels, params)), 'utf8');

console.log('round-trip:', sjcl.decrypt('c928f7180e21ff8eae69f0b039d5279e90fa68607851d1a3835b8de2b739dba7', encryptProject(board)) === board);
const details = board.split('<detail ').slice(1);
console.log(`\nBOARD FILE — ${details.length} details:`);
for (const d of details) {
  const name = (d.match(/description="([^"]+)"/) || [])[1];
  const w = (d.match(/widthFull="([\d.]+)"/) || [])[1];
  const h = (d.match(/heightFull="([\d.]+)"/) || [])[1];
  const amt = (d.match(/amount="(\d+)"/) || [])[1];
  const ops = (d.match(/<operation /g) || []).length;
  const cups = (d.match(/d="35"/g) || []).length;
  const thru = (d.match(/d="7"/g) || []).length;
  const pins = (d.match(/d="5"/g) || []).length;
  console.log(`  ${name.padEnd(14)} ${w}×${h}  ×${amt}  — ${ops} holes (thru7:${thru} pin5:${pins} cup35:${cups})`);
}
