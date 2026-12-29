// Memotret tiap tautan di config.json > daftarTautan memakai Chrome/Chromium tanpa tampilan.
// Hasil: assets/tangkapan/*.png dan index.json (url -> berkas). Jalankan: node scripts/tangkap-layar.mjs
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const cfg = JSON.parse(readFileSync("config.json", "utf8")), dir = "assets/tangkapan";
mkdirSync(dir, { recursive: true });
let lama = {}; try { lama = JSON.parse(readFileSync(`${dir}/index.json`, "utf8")); } catch {}
const chrome = [process.env.CHROME, "google-chrome", "chromium-browser", "chromium"].filter(Boolean).find((c) => {
  try { execFileSync(c, ["--version"], { stdio: "ignore" }); return true; } catch { return false; }
});
if (!chrome) { console.error("Chrome/Chromium tidak ditemukan. Termux: pkg install x11-repo chromium"); process.exit(1); }
const hasil = {};
for (const x of cfg.daftarTautan || []) {
  let url = String(x.url ?? "").trim(); const kunci = url;
  if (url && !/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
  if (!/^https?:/i.test(url)) continue;
  const file = `${dir}/${createHash("sha1").update(url).digest("hex").slice(0, 12)}.png`;
  try {
    execFileSync(chrome, ["--headless", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--window-size=1200,900",
      "--virtual-time-budget=10000", `--screenshot=${process.cwd()}/${file}`, url], { stdio: "ignore", timeout: 60000 });
    if (!existsSync(file)) throw Error("tidak ada hasil");
    hasil[kunci] = file; console.log("OK   ", url);
  } catch (e) { if (lama[kunci]) hasil[kunci] = lama[kunci]; console.warn("GAGAL", url, e.message.split("\n")[0]); }
}
writeFileSync(`${dir}/index.json`, JSON.stringify(hasil, null, 2));
