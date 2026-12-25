// Phase 5 browser automation (PLAN.md R-9): Playwright drives headless
// Chromium against the demo build in BOTH CSP modes:
//
//   A. eval-allowed + on-chain: chunks published to an Anvil gateway; the
//      page's ONLY chain channel is an injected EIP-1193 provider bridged
//      to the test's Node-side connection. CSP: script-src 'self'
//      'unsafe-inline' 'unsafe-eval'.
//   B. SRI + ipfs-style: chunks served over HTTP with integrity hashes;
//      CSP: script-src 'self' (no unsafe-eval, no unsafe-inline).
//
// Both boot the demo app and assert the rendered DOM. Run:
//   node packages/e2e/browser-test.mjs

import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ethers } from "ethers";
import { chromium } from "playwright";
import { publishChunks, chainProvider } from "../publisher/src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEMO = path.join(__dirname, "fixtures/demo");
const ANVIL_PORT = 18600 + Math.floor(Math.random() * 300);
const RPC = `http://127.0.0.1:${ANVIL_PORT}`;

const processes = [];
process.on("exit", () => processes.forEach((p) => p.kill()));

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { cwd: DEMO, stdio: ["ignore", "pipe", "pipe"], ...opts });
}

async function waitForRpc(url, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
      });
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("anvil did not start");
}

function serveDir(dir) {
  const server = createServer((req, res) => {
    const p = path.join(dir, decodeURIComponent(req.url === "/" ? "/index.html" : req.url));
    let body;
    try {
      body = readFileSync(p);
    } catch {
      res.writeHead(404);
      res.end();
      return;
    }
    const type = p.endsWith(".js") ? "text/javascript"
      : p.endsWith(".json") ? "application/json"
      : "text/html";
    res.writeHead(200, { "content-type": type });
    res.end(body);
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

function compile(contract) {
  const artifact = JSON.parse(
    readFileSync(path.join(__dirname, `../../contracts/out/${contract}.sol/${contract}.json`), "utf-8")
  );
  return { abi: artifact.abi, bytecode: artifact.bytecode.object };
}

// Patch the built index.html: inject a CSP meta and the config script.
function hostPage(distDir, { csp, configInline, entryScript }) {
  const html = `<!doctype html>
<html><head>
<meta http-equiv="Content-Security-Policy" content="${csp}">
<title>prawna e2e</title>
</head>
<body><div id="app"></div>
${configInline ? `<script>${configInline}</script>` : ""}
<script type="module" src="${entryScript}"></script>
</body></html>`;
  writeFileSync(path.join(distDir, "index.html"), html);
}

async function bootAndAssert(browser, url, label) {
  const page = await browser.newPage();
  const failures = [];
  page.on("pageerror", (e) => failures.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") failures.push(`console: ${m.text()}`); });
  await page.goto(url);
  await page.waitForFunction(() => document.getElementById("app")?.children.length > 0, null, { timeout: 15000 });
  const text = await page.textContent("#app");
  if (!text.includes("Demo")) throw new Error(`${label}: missing heading (got: ${text})`);
  if (!text.includes("total: 14")) throw new Error(`${label}: wrong total (got: ${text})`);
  if (failures.length) throw new Error(`${label}: page errors:\n${failures.join("\n")}`);
  const loaded = await page.evaluate(() => Object.keys(globalThis.__prawnaLoaded ?? {}).length >= 0);
  console.log(`  ${label}: rendered "${text.replaceAll("\n", " ").trim()}"`);
  await page.close();
  return loaded;
}

async function main() {
  const browser = await chromium.launch();

  // -- Scenario A: eval-allowed, chunks served from the chain (EIP-1193 only)
  console.log("scenario A: eval-allowed + on-chain (EIP-1193 only)");
  run("npx", ["vite", "build", "--mode", "onchain"]);
  const distA = path.join(DEMO, "dist");
  const manifestA = JSON.parse(readFileSync(path.join(distA, "prawna-manifest.json"), "utf-8"));

  // start anvil, deploy gateway, publish the compressed chunks
  const anvil = spawn("anvil", ["--port", String(ANVIL_PORT), "--silent"], { stdio: "ignore" });
  processes.push(anvil);
  await waitForRpc(RPC);
  const provider = new ethers.JsonRpcProvider(RPC);
  const signer = await provider.getSigner(0);
  const gw = compile("PrawnaGateway");
  const px = compile("PrawnaProxy");
  const logic = await (await new ethers.ContractFactory(gw.abi, gw.bytecode, signer).deploy()).waitForDeployment();
  const initData = new ethers.Interface(gw.abi).encodeFunctionData("initialize", [await signer.getAddress()]);
  const proxy = await (await new ethers.ContractFactory(px.abi, px.bytecode, signer).deploy(await logic.getAddress(), initData)).waitForDeployment();
  const gatewayAddress = await proxy.getAddress();

  const chunkSources = {};
  for (const f of readdirSync(path.join(distA, "chunks"))) {
    chunkSources[f.replace(/\.js$/, "")] = readFileSync(path.join(distA, "chunks", f), "utf-8");
  }
  await publishChunks(chunkSources, gatewayAddress, signer, {});
  console.log(`  published ${Object.keys(chunkSources).length} chunks to gateway ${gatewayAddress}`);

  // host page: CSP allows eval+inline; EIP-1193 bridge is the only chain channel
  const entryScript = readdirSync(path.join(distA, "assets")).find((f) => f.endsWith(".js"));
  hostPage(distA, {
    csp: "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    configInline: `globalThis.__prawna = { gateway: ${JSON.stringify(gatewayAddress)} };`,
    entryScript: `assets/${entryScript}`,
  });
  const serverA = await serveDir(distA);
  processes.push({ kill: () => serverA.close() });
  const portA = serverA.address().port;

  // inject the EIP-1193 provider BEFORE any page script runs; bridge to Node
  const contextA = await browser.newContext();
  await contextA.exposeFunction("__prawnaRpc", (args) => {
    console.log("  [rpc]", args.method, JSON.stringify(args.params)?.slice(0, 80));
    return provider.send(args.method, args.params).then((r) => {
      console.log("  [rpc ok]", String(r).slice(0, 60));
      return r;
    }).catch((e) => {
      console.log("  [rpc err]", e.message.slice(0, 120));
      throw e;
    });
  });
  await contextA.addInitScript(() => {
    globalThis.ethereum = {
      request: (args) => globalThis.__prawnaRpc(args),
    };
  });
  const pageA = await contextA.newPage();
  const failuresA = [];
  pageA.on("pageerror", (e) => failuresA.push(e.message));
  pageA.on("console", (m) => { if (m.type() === "error") failuresA.push(`console: ${m.text()}`); });
  await pageA.goto(`http://127.0.0.1:${portA}/`);
  try {
    await pageA.waitForFunction(() => document.getElementById("app")?.children.length > 0, null, { timeout: 15000 });
  } catch (e) {
    const state = await pageA.evaluate(() => ({
      prawnaError: globalThis.__prawnaError ?? null,
      loaded: typeof globalThis.__prawnaLoaded,
      appOuter: document.getElementById("app")?.outerHTML?.slice(0, 200) ?? null,
      bodyHtml: document.body.innerHTML.slice(0, 300),
    })).catch((err) => ({ evalErr: err.message }));
    throw new Error(`scenario A: timeout. page errors:\n${failuresA.join("\n")}\nstate: ${JSON.stringify(state)}`);
  }
  const textA = await pageA.textContent("#app");
  if (!textA.includes("Demo") || !textA.includes("total: 14")) {
    throw new Error(`scenario A: bad render: ${textA}\nerrors: ${failuresA.join("; ")}`);
  }
  console.log(`  scenario A rendered: "${textA.replaceAll("\n", " ").trim()}" via chain provider`);
  await pageA.close();
  await contextA.close();

  // -- Scenario B: SRI, chunks over HTTP with integrity, no eval
  console.log("scenario B: SRI + HTTP (no unsafe-eval, no unsafe-inline)");
  rmSync(distA, { recursive: true, force: true });
  // rebuild with sri (the demo's vite.config forwards PRAWNA_SRI)
  run("npx", ["vite", "build", "--mode", "onchain"], {
    env: { ...process.env, PRAWNA_SRI: "1" },
  });
  const distB = path.join(DEMO, "dist");
  const manifestB = JSON.parse(readFileSync(path.join(distB, "prawna-manifest.json"), "utf-8"));
  if (!manifestB.sri) throw new Error("manifest is not SRI mode — plugin did not pick up PRAWNA_SRI");
  const entryScriptB = readdirSync(path.join(distB, "assets")).find((f) => f.endsWith(".js"));
  // config must be external (no inline scripts under this CSP)
  writeFileSync(
    path.join(distB, "config.js"),
    `globalThis.__prawna = { chunkBase: "./chunks/" };`
  );
  writeFileSync(
    path.join(distB, "index.html"),
    `<!doctype html><html><head>
<meta http-equiv="Content-Security-Policy" content="script-src 'self'">
</head><body><div id="app"></div>
<script src="./config.js"></script>
<script type="module" src="./assets/${entryScriptB}"></script>
</body></html>`
  );
  const serverB = await serveDir(distB);
  processes.push({ kill: () => serverB.close() });
  const portB = serverB.address().port;
  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  const failuresB = [];
  pageB.on("pageerror", (e) => failuresB.push(e.message));
  await pageB.goto(`http://127.0.0.1:${portB}/`);
  await pageB.waitForFunction(() => document.getElementById("app")?.children.length > 0, null, { timeout: 15000 });
  const textB = await pageB.textContent("#app");
  if (!textB.includes("Demo") || !textB.includes("total: 14")) {
    throw new Error(`scenario B: bad render: ${textB}\nerrors: ${failuresB.join("; ")}`);
  }
  console.log(`  scenario B rendered: "${textB.replaceAll("\n", " ").trim()}" via SRI scripts`);
  await pageB.close();
  await contextB.close();

  await browser.close();
  console.log("\nBROWSER PROOF OK (both CSP modes)");
  // tear down anvil + the HTTP servers so the process can exit (the
  // process-exit hook alone cannot run: open servers keep the loop alive)
  for (const p of processes) {
    try {
      const r = p.kill();
      if (r && typeof r.then === "function") await r;
    } catch {}
  }
}

main().catch((e) => {
  console.error(e);
  processes.forEach((p) => p.kill());
  process.exit(1);
});
