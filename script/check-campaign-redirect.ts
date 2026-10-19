/**
 * Production-stack smoke test. Run after npm run build.
 * CRM/database are replaced before loading routes: no secrets or leads touched.
 */
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { request } from "node:http";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { CAMPAIGN_REDIRECT } from "../server/campaign-redirect";

const result = await build({
  stdin: {
    contents: `
      import express from "express";
      import { createServer } from "node:http";
      import { CAMPAIGN_REDIRECT, createCampaignRedirect } from "./server/campaign-redirect";
      import { registerRoutes } from "./server/routes";
      import { serveStatic } from "./server/static";
      (async () => {
        const ports = [];
        for (const enabled of [true, false, CAMPAIGN_REDIRECT.enabled]) {
          const app = express();
          const server = createServer(app);
          app.set("trust proxy", 1);
          app.use(createCampaignRedirect({ enabled, production: true }));
          app.use(express.json());
          await registerRoutes(server, app);
          serveStatic(app);
          await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
          ports.push(server.address().port);
        }
        process.send(ports);
      })().catch(error => { console.error(error); process.exit(1); });
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  write: false,
  define: { __dirname: JSON.stringify(resolve("dist")) },
  plugins: [{
    name: "isolate-crm-and-database",
    setup(builder) {
      builder.onLoad({ filter: /server\/(activecampaign|lead-store)\.ts$/ }, args => ({
        contents: args.path.endsWith("activecampaign.ts")
          ? `export const missingConfig=()=>[], isConfigured=()=>false;
             export const registerLead=()=>{throw Error("Unexpected CRM call")};`
          : `export const isEnabled=()=>false, listUnsynced=async()=>[];
             export const saveLead=()=>{throw Error("Unexpected database call")},
             markCrmStatus=()=>{throw Error("Unexpected database call")};`,
        loader: "ts",
      }));
    },
  }],
});

const child = spawn(process.execPath, ["-e", result.outputFiles[0].text], {
  cwd: process.cwd(),
  stdio: ["ignore", "ignore", "inherit", "ipc"],
});
const timeout = setTimeout(() => child.kill(), 20_000);
const ports = await new Promise<number[]>((resolvePorts, reject) => {
  child.once("message", message => resolvePorts(message as number[]));
  child.once("error", reject);
  child.once("exit", code => reject(new Error(`Smoke server exited: ${code}`)));
});

function call(port: number, path: string, host: string, method = "GET") {
  return new Promise<{ status: number; headers: import("node:http").IncomingHttpHeaders; body: string }>(
    (resolveResponse, reject) => {
      const req = request({
        hostname: "127.0.0.1", port, path, method,
        headers: { Host: host, ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
      }, res => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", chunk => { body += chunk; });
        res.on("end", () => resolveResponse({ status: res.statusCode!, headers: res.headers, body }));
      });
      req.on("error", reject);
      req.end(method === "POST" ? "{}" : undefined);
    },
  );
}

try {
  const host = "academy-po.psicometriaonline.com.br";
  const query = "?utm_source=meta&src=one&src=two&empty=&x=a+b&x=%2b";
  // Exercise the actual shipping switch as well as both hypothetical states.
  for (const path of ["/", "/planos", "/sobre", "/legal/termos", "/legal/privacidade"]) {
    const current = await call(ports[2], path + query, host);
    if (CAMPAIGN_REDIRECT.enabled) {
      assert.equal(current.status, 302);
      assert.equal(current.headers.location, CAMPAIGN_REDIRECT.destination + query);
    } else {
      assert.equal(current.status, 200);
      assert.equal(current.headers.location, undefined);
      assert.equal(current.headers["cache-control"], "no-cache");
      assert.match(current.body, /id="root"/);
    }
  }
  const redirect = await call(ports[0], "/planos" + query, host);
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.location, "https://eternos.psicometriaonline.com.br/" + query);
  assert.equal(redirect.headers["cache-control"], "no-store, max-age=0");
  assert.equal(redirect.body, "");

  const original = await call(ports[1], "/" + query, host);
  assert.equal(original.status, 200);
  assert.equal(original.headers.location, undefined);
  assert.match(original.body, /id="root"/);
  const jsAsset = original.body.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(jsAsset, "Real production HTML must reference a JS asset");
  const asset = await call(ports[0], jsAsset, host);
  assert.equal(asset.status, 200);
  assert.match(asset.headers["content-type"]!, /javascript/);
  assert.match(asset.headers["cache-control"]!, /immutable/);
  assert.equal(asset.headers.location, undefined);

  const font = await call(ports[0], "/fonts-v1/dmsans-latin.woff2", host, "HEAD");
  assert.equal(font.status, 200);
  assert.match(font.headers["content-type"]!, /font/);
  assert.equal(font.headers.location, undefined);

  // Invalid body stops at validation, without integrations or lead creation.
  const api = await call(ports[0], "/api/leads", host, "POST");
  assert.equal(api.status, 400);
  assert.equal(JSON.parse(api.body).message, "Dados inválidos.");
  assert.equal(api.headers.location, undefined);

  // Root health probes use an internal/localhost Host and must get the app.
  for (const otherHost of ["localhost", "academy-landingpage.replit.app"]) {
    const page = await call(ports[0], "/", otherHost);
    assert.equal(page.status, 200);
    assert.equal(page.headers.location, undefined);
    assert.match(page.body, /id="root"/);
  }
  console.log("Production smoke passed: redirect, restoration, real JS/font, API validation and root health/alternate host.");
} finally {
  clearTimeout(timeout);
  const exited = once(child, "exit");
  child.kill();
  await exited;
}