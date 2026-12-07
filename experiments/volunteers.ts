/**
 * Çalışan bir koordinatöre N headless gönüllü bağlar ve Ctrl+C'ye kadar açık tutar
 * (ajan demosu ve elle denemeler için; deney koşuları browser.ts ile).
 *
 *   node experiments/volunteers.ts --url http://127.0.0.1:8787 --n 4 [--faulty 1 --fault random]
 */
import { chromium } from "playwright";

const args = process.argv.slice(2);
const flag = (n: string, d?: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const url = flag("--url", process.env.COORDINATOR_URL ?? "http://127.0.0.1:8787")!;
const n = Number(flag("--n", "4"));
const faulty = Number(flag("--faulty", "0"));
const fault = flag("--fault", "random")!;

const browser = await chromium.launch({
  executablePath: flag("--chromium") ?? process.env.CHROMIUM_PATH ?? undefined,
  args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"],
});
for (let i = 0; i < n; i++) {
  const page = await (await browser.newContext()).newPage();
  const q = new URLSearchParams({ autostart: "1", cpu: "high", ...(i < faulty ? { fault, s: "1" } : {}) });
  await page.goto(`${url}/volunteer.html?${q}`);
}
console.log(`${n} headless gönüllü bağlandı → ${url}${faulty ? ` (${faulty} tanesi hatalı: ${fault})` : ""}. Kapatmak için Ctrl+C.`);
const stop = async () => { await browser.close(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
