// Copies the QR decoder (zxing_reader.wasm) into public/zxing/ after every install.
// Phones without a built-in barcode reader (e.g. iPhone Safari) need it for the
// check-in scanner; serving it ourselves avoids loading it from a public CDN.
// It's regenerated each install, so it always matches the installed version.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const src = path.join("node_modules", "zxing-wasm", "dist", "reader", "zxing_reader.wasm");
const dest = path.join("public", "zxing", "zxing_reader.wasm");

if (existsSync(src)) {
  mkdirSync(path.dirname(dest), { recursive: true });
  copyFileSync(src, dest);
}
