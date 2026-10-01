import assert from "node:assert/strict";
import { request } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import express from "express";
import { CAMPAIGN_REDIRECT, createCampaignRedirect } from "./campaign-redirect";

function fixture(enabled: boolean, production: boolean) {
  const app = express();
  app.set("trust proxy", 1);
  app.use(createCampaignRedirect({ enabled, production }));
  // Downstream handlers act as sentinels: no CRM or external API calls.
  app.post("/api/leads", express.json(), (req, res) => res.json(req.body));
  app.use((_req, res) => res.status(200).send("ORIGINAL_APP"));
  return app.listen(0, "127.0.0.1");
}

const servers: ReturnType<typeof fixture>[] = [];
before(async () => {
  servers.push(fixture(true, true), fixture(false, true), fixture(true, false));
  await Promise.all(servers.map(server => new Promise<void>(resolve => {
    if (server.listening) resolve();
    else server.once("listening", resolve);
  })));
});
after(async () => {
  await Promise.all(servers.map(server => new Promise<void>((resolve, reject) =>
    server.close(error => error ? reject(error) : resolve()),
  )));
});

function call(
  path: string,
  options: {
    server?: number;
    host?: string;
    method?: string;
    forwardedHost?: string;
    body?: string;
  } = {},
) {
  return new Promise<{ status: number; headers: import("node:http").IncomingHttpHeaders; body: string }>(
    (resolve, reject) => {
      const port = (servers[options.server ?? 0].address() as AddressInfo).port;
      const req = request({
        hostname: "127.0.0.1",
        port,
        path,
        method: options.method ?? "GET",
        headers: {
          Host: options.host ?? CAMPAIGN_REDIRECT.sourceHost,
          ...(options.forwardedHost ? { "X-Forwarded-Host": options.forwardedHost } : {}),
          ...(options.body ? {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(options.body),
          } : {}),
        },
      }, res => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", chunk => { body += chunk; });
        res.on("end", () => resolve({ status: res.statusCode!, headers: res.headers, body }));
      });
      req.on("error", reject);
      req.end(options.body);
    },
  );
}

for (const path of ["/", "/index.html", "/sobre", "/planos", "/planos/", "/legal/termos", "/legal/privacidade"]) {
  for (const method of ["GET", "HEAD"]) {
    test(`${method} ${path}: 302 with no cache and no application body`, async () => {
      const res = await call(path, { method });
      assert.equal(res.status, 302);
      assert.equal(res.headers.location, CAMPAIGN_REDIRECT.destination);
      assert.equal(res.headers["cache-control"], "no-store, max-age=0");
      assert.equal(res.body, "");
    });
  }
}

for (const query of [
  "?utm_source=meta&utm_medium=cpc&utm_campaign=promo&utm_content=A&utm_term=B&src=promo&sck=abc&gclid=123&fbclid=456",
  "?src=a&src=b&empty=&flag&text=um+dois&space=um%20dois&encoded=%2f%2F%26%3D%25",
  "?utm_campaign=promo%C3%A7%C3%A3o&custom=a%3Fb%23c&redirect=https%3A%2F%2Fexample.org",
  "?x=%0D%0ALocation%3Aevil&x=%ZZ&&other=",
  "?",
]) {
  test(`query preserved exactly: ${query}`, async () => {
    const res = await call("/planos" + query);
    assert.equal(res.status, 302);
    assert.equal(res.headers.location, CAMPAIGN_REDIRECT.destination + query);
  });
}

for (const path of [
  "/api", "/api/leads", "/api/anything", "/assets/app.js", "/assets",
  "/fonts-v1/dmsans-latin.woff2", "/fonts/dmsans-latin.woff2",
  "/logos/USP.webp", "/favicon.webp", "/robots.txt", "/sitemap.xml",
  "/.well-known/test", "/health", "/healthz", "/readyz", "/metrics",
  "/unknown-route",
]) {
  test(`technical/file/unrecognized route bypass: ${path}`, async () => {
    const res = await call(path + "?src=keep");
    assert.equal(res.status, 200);
    assert.equal(res.headers.location, undefined);
    assert.equal(res.body, "ORIGINAL_APP");
  });
}

for (const host of [
  "academy-landingpage.replit.app", "preview.replit.dev",
  "eternos.psicometriaonline.com.br", "localhost",
  "academy-po.psicometriaonline.com.br.evil.example",
]) {
  test(`other host bypass, even with spoofed forwarded host: ${host}`, async () => {
    const res = await call("/", { host, forwardedHost: CAMPAIGN_REDIRECT.sourceHost });
    assert.equal(res.status, 200);
    assert.equal(res.headers.location, undefined);
  });
}

test("case-insensitive host with port is accepted", async () => {
  const res = await call("/", { host: "ACADEMY-PO.PSICOMETRIAONLINE.COM.BR:443" });
  assert.equal(res.status, 302);
});

for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
  test(`${method} never redirects`, async () => {
    const res = await call("/planos?src=a", { method });
    assert.equal(res.status, 200);
    assert.equal(res.headers.location, undefined);
  });
}

test("lead POST reaches original handler with unchanged body", async () => {
  const body = JSON.stringify({ website: "test-bot", utm: { utm_source: "test" } });
  const res = await call("/api/leads", { method: "POST", body });
  assert.equal(res.status, 200);
  assert.equal(res.headers.location, undefined);
  assert.deepEqual(JSON.parse(res.body), JSON.parse(body));
});

for (const [server, label] of [[1, "campaign disabled"], [2, "development"]] as const) {
  test(`${label}: original page restored including query string`, async () => {
    for (const path of ["/?utm_source=meta", "/planos?src=promo"]) {
      const res = await call(path, { server });
      assert.equal(res.status, 200);
      assert.equal(res.headers.location, undefined);
      assert.equal(res.headers["cache-control"], undefined);
      assert.equal(res.body, "ORIGINAL_APP");
    }
  });
}