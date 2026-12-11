// usage: node split.js <out dir> <src.png> <ID|-> [<ID> <ID> <ID>]   one id = single image; four ids = 2x2 grid (TL TR BL BR)
// Each ID is a card's internal id (odin) or its catalog code (NC0001, from scripts/cards/card-index.md); files are
// always saved under the internal id, since codes change when cards are added.
const Jimp = require("jimp-compact");
const path = require("path");
const CARDS = require(path.join(__dirname, "../../src/data/cards.json")).cards;
const toId = (x) => {
  if (x === "-") return x;
  const c = CARDS.find((c) => c.id === x || c.code === x);
  if (!c) throw new Error(`Unknown card ${x}`);
  return c.id;
};
const [out, src, ...given] = process.argv.slice(2);
const ids = given.map((g) => g.split("+").map(toId).join("+"));
const lum = (im, x, y) => { const c = Jimp.intToRGBA(im.getPixelColor(x, y)); return c.r + c.g + c.b; };
(async () => {
  const im = await Jimp.read(src);
  const W = im.bitmap.width, H = im.bitmap.height;
  const save = async (img, id) => { for (const i of id.split('+')) { await img.clone().resize(576, 384, Jimp.RESIZE_BILINEAR).quality(80).writeAsync(`${out}/${i}.jpg`); console.log(i); } };
  if (ids.length === 1) return save(im, ids[0]);
  // find the gutter: the darkest column / row band near the middle
  const darkCol = (x) => { let s = 0; for (let y = 0; y < H; y += 4) s += lum(im, x, y); return s; };
  const darkRow = (y) => { let s = 0; for (let x = 0; x < W; x += 4) s += lum(im, x, y); return s; };
  const band = (fn, lo, hi) => { const d = []; for (let i = lo; i < hi; i++) d.push([fn(i), i]); const min = Math.min(...d.map(a => a[0])); const dark = d.filter(a => a[0] < min * 1.5 + 2000).map(a => a[1]); return [Math.min(...dark), Math.max(...dark)]; };
  const [gx0, gx1] = band(darkCol, W / 2 - 40, W / 2 + 40), [gy0, gy1] = band(darkRow, H / 2 - 40, H / 2 + 40);
  const m = 2; // trim the gutter's anti-aliased edge
  const boxes = [[0, 0, gx0 - m, gy0 - m], [gx1 + 1 + m, 0, W, gy0 - m], [0, gy1 + 1 + m, gx0 - m, H], [gx1 + 1 + m, gy1 + 1 + m, W, H]];
  console.error('gutter x', gx0, gx1, 'y', gy0, gy1);
  for (let k = 0; k < 4; k++) { const [x0, y0, x1, y1] = boxes[k]; await save(im.clone().crop(x0, y0, x1 - x0, y1 - y0), ids[k]); }
})();
