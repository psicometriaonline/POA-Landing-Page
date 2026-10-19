import type { RequestHandler } from "express";

/**
 * Campaign switch: set enabled to false and republish to restore the Academy.
 * This is intentionally code configuration, not a public endpoint.
 */
export const CAMPAIGN_REDIRECT = {
  enabled: false,
  sourceHost: "academy-po.psicometriaonline.com.br",
  destination: "https://eternos.psicometriaonline.com.br/",
} as const;

// Explicit frontend routes: never intercept APIs, files or health checks.
const PAGE_PATHS = new Set([
  "/",
  "/index.html",
  "/sobre",
  "/planos",
  "/legal/termos",
  "/legal/privacidade",
]);

export function createCampaignRedirect(
  options: { enabled: boolean; production: boolean },
): RequestHandler {
  return (req, res, next) => {
    if (
      !options.enabled ||
      !options.production ||
      (req.method !== "GET" && req.method !== "HEAD")
    ) {
      return next();
    }

    // Use the actual Host, not X-Forwarded-Host supplied by clients. The
    // existing trust-proxy setting is intended for IPs, not redirect selection.
    const host = (req.headers.host ?? "").toLowerCase().replace(/:\d+$/, "");
    if (host !== CAMPAIGN_REDIRECT.sourceHost) return next();

    const rawUrl = req.originalUrl;
    const queryStart = rawUrl.indexOf("?");
    const rawPath = queryStart === -1 ? rawUrl : rawUrl.slice(0, queryStart);
    const path = rawPath === "/" ? "/" : rawPath.replace(/\/$/, "");
    if (!PAGE_PATHS.has(path)) return next();

    // Do not parse or reserialize: preserve ordering, duplicate keys, empty
    // values, '+' and percent-encoding byte for byte, including a bare '?'.
    const query = queryStart === -1 ? "" : rawUrl.slice(queryStart);
    res.status(302);
    res.setHeader("Cache-Control", "no-store, max-age=0");
    // Set Location directly: Express redirect() would encode the URL again.
    res.setHeader("Location", CAMPAIGN_REDIRECT.destination + query);
    res.end();
  };
}