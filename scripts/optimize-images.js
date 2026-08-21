/**
 * Re-encode /img assets for the web.
 * Usage: npm run optimize:images
 */
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const dir = path.join(__dirname, "..", "img");

async function optimize() {
  const files = fs.readdirSync(dir).filter((f) => /\.jpe?g$/i.test(f));
  for (const f of files) {
    const p = path.join(dir, f);
    const before = fs.statSync(p).size;
    const maxW = /driver-/i.test(f)
      ? 640
      : /feature-|hero|login/i.test(f)
        ? 1600
        : 1200;
    const buf = await sharp(p)
      .rotate()
      .resize({ width: maxW, height: maxW, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 78, mozjpeg: true })
      .toBuffer();
    fs.writeFileSync(p, buf);
    const after = fs.statSync(p).size;
    console.log(
      `${f}: ${Math.round(before / 1024)}KB → ${Math.round(after / 1024)}KB (max width ${maxW})`
    );
  }
}

optimize().catch((err) => {
  console.error(err);
  process.exit(1);
});
