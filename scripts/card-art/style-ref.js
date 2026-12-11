// Builds the style reference image attached to the first message of every new art chat:
// a 2x2 of finished cards (default: the Japanese gods Amaterasu, Ame-no-Mi-Kurami, Takami-Musubi, Inari).
// usage: node scripts/card-art/style-ref.js <out.jpg> [ID ID ID ID]   (internal card ids, the art file names)
const Jimp = require('jimp-compact');
const path = require('path');
const [out, ...given] = process.argv.slice(2);
const ids = given.length === 4 ? given : ['amaterasu', 'ame_no_mi_kurami', 'takami_musubi', 'inari'];
(async () => {
  const W = 576, H = 384, G = 8;
  const sheet = new Jimp(W * 2 + G, H * 2 + G, 0x000000ff);
  for (let i = 0; i < 4; i++) {
    const im = await Jimp.read(path.join(__dirname, '../../assets/cards', ids[i] + '.jpg'));
    sheet.composite(im, (i % 2) * (W + G), Math.floor(i / 2) * (H + G));
  }
  await sheet.quality(90).writeAsync(out);
  console.log(out);
})();
