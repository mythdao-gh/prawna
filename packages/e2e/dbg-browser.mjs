import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const DEMO = "packages/e2e/fixtures/demo";
const distA = path.join(DEMO, "dist");

const server = createServer((req, res) => {
  const p = path.join(distA, decodeURIComponent(req.url === "/" ? "/index.html" : req.url));
  let body;
  try { body = readFileSync(p); } catch { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "content-type": p.endsWith(".js") ? "text/javascript" : p.endsWith(".json") ? "application/json" : "text/html" });
  res.end(body);
});
server.listen(0, async () => {
  const port = server.address().port;
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  await ctx.exposeFunction("__prawnaRpc", (args) => { console.log("[rpc]", args.method); return "0x0"; });
  await ctx.addInitScript(() => {
    globalThis.ethereum = { request: (args) => globalThis.__prawnaRpc(args) };
  });
  const page = await ctx.newPage();
  page.on("console", (m) => console.log("[console]", m.type(), m.text()));
  page.on("pageerror", (e) => console.log("[pageerror]", e.message));
  page.on("requestfailed", (r) => console.log("[reqfail]", r.url(), r.failure()?.errorText));
  page.on("request", (r) => console.log("[req]", r.url()));
  await page.goto(`http://127.0.0.1:${port}/`);
  await new Promise((r) => setTimeout(r, 4000));
  console.log("app html:", await page.evaluate(() => document.getElementById("app")?.innerHTML?.slice(0, 100)));
  console.log("__prawnaLoaded:", await page.evaluate(() => String(globalThis.__prawnaLoaded)));
  await browser.close();
  server.close();
  process.exit(0);
});
