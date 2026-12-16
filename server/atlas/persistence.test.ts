import { afterAll, beforeAll, describe, expect, it } from "vitest";
import express from "express";
import { createServer, type Server } from "node:http";
import { randomBytes } from "node:crypto";
import { registerAtlasRoutes } from "./routes";

const key = randomBytes(32).toString("hex");
const otherKey = randomBytes(32).toString("hex");
let server: Server;
let origin = "";
let trackId = "";
let searchId = "";
let catalogTrackId = "";
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  owner = key
) {
  const response = await fetch(origin + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Atlas-Key": owner },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}
beforeAll(async () => {
  if (!process.env.DATABASE_URL)
    throw new Error(
      "Managed database is required for the persistence integration test."
    );
  const app = express();
  app.use(express.json());
  registerAtlasRoutes(app);
  server = createServer(app);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Test listener failed");
  origin = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  if (trackId) await request(`/api/tracks/${trackId}`, "DELETE");
  if (searchId) await request(`/api/searches/${searchId}`, "DELETE");
  if (catalogTrackId) await request(`/api/tracks/${catalogTrackId}`, "DELETE");
  if (server) {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
describe("real private persistence and API ownership", () => {
  it("requires a private browser capability", async () => {
    const response = await request("/api/tracks", "GET", undefined, "short");
    expect(response.status).toBe(401);
  });
  it("stores a selected Amazon URL without pretending it is monitored", async () => {
    const response = await request("/api/tracks", "POST", {
      url: "https://www.amazon.com/dp/B0ATLAS1234?utm_source=integration",
      label: "Private integration fixture",
      targetPrice: 25,
      currency: "USD",
    });
    expect(response.status).toBe(201);
    trackId = response.body.track.id;
    expect(response.body.track.status).toBe("needs_authorization");
    expect(response.body.track.lastCheckedAt).toBe(null);
    expect(response.body.track.url).not.toContain("utm_source");
    const read = await request("/api/tracks");
    expect(
      read.body.tracks.find((t: { id: string }) => t.id === trackId).targetPrice
    ).toBe(25);
    expect(JSON.stringify(read.body)).not.toContain(key);
    expect(JSON.stringify(read.body)).not.toContain("ownerHash");
  });
  it("does not reveal or mutate another browser's private item", async () => {
    const listed = await request("/api/tracks", "GET", undefined, otherKey);
    expect(listed.body.tracks).toEqual([]);
    expect(
      (
        await request(
          `/api/tracks/${trackId}`,
          "PATCH",
          { label: "Not allowed" },
          otherKey
        )
      ).status
    ).toBe(404);
    expect(
      (await request(`/api/tracks/${trackId}`, "DELETE", undefined, otherKey))
        .status
    ).toBe(404);
  });
  it("deduplicates a URL and records manual evidence without false verification", async () => {
    const duplicate = await request("/api/tracks", "POST", {
      url: "https://www.amazon.com/dp/B0ATLAS1234",
      label: "Duplicate",
    });
    expect(duplicate.body.track.id).toBe(trackId);
    const result = await request(
      `/api/tracks/${trackId}/observations`,
      "POST",
      {
        amount: 24.99,
        currency: "USD",
        note: "User-entered test observation; not a merchant quote.",
      }
    );
    expect(result.status).toBe(201);
    expect(result.body.track.observations[0].type).toBe("manual");
    expect(result.body.track.lastCheckedAt).toBe(null);
    const checked = await request(`/api/tracks/${trackId}/check`, "POST", {});
    expect(checked.body.changed).toBe(false);
    expect(checked.body.track.status).toBe("needs_authorization");
    expect(checked.body.track.lastCheckedAt).toBe(null);
    expect(checked.body.track.lastAttemptAt).toBeTruthy();
  });
  it("rejects unsafe URLs and invalid observations without writes", async () => {
    expect(
      (
        await request("/api/tracks", "POST", {
          url: "https://127.0.0.1/private",
        })
      ).status
    ).toBe(400);
    expect(
      (
        await request(`/api/tracks/${trackId}/observations`, "POST", {
          amount: -1,
          currency: "USD",
          note: "Invalid",
        })
      ).status
    ).toBe(400);
  });
  it("persists a keyword search with safe filter keys only", async () => {
    const saved = await request("/api/searches", "POST", {
      label: "Private test query",
      query: "developer",
      filters: { category: "Developer", internal: "not allowed" },
    });
    expect(saved.status).toBe(201);
    searchId = saved.body.search.id;
    expect(saved.body.search.filters).toEqual({ category: "Developer" });
    const read = await request("/api/searches");
    expect(
      read.body.searches.some((s: { id: string }) => s.id === searchId)
    ).toBe(true);
    expect(
      (await request("/api/searches", "GET", undefined, otherKey)).body.searches
    ).toEqual([]);
  });
  it("checks published catalog data without inventing a price change or advancing merchant verification", async () => {
    const catalog = await request("/api/catalog");
    const offer = catalog.body.offers[0];
    expect(offer).toBeTruthy();
    const created = await request("/api/tracks", "POST", { offerId: offer.id });
    expect(created.status).toBe(201);
    catalogTrackId = created.body.track.id;
    expect(created.body.track.observations).toHaveLength(1);
    const checked = await request(
      `/api/tracks/${catalogTrackId}/check`,
      "POST",
      {}
    );
    expect(checked.body.changed).toBe(false);
    expect(checked.body.track.observations).toHaveLength(1);
    // System-written snapshot text follows the reader's language (default edition is Chinese).
    expect(checked.body.track.observations[0].priceLabel).toBe(
      offer.priceLabel
    );
    expect(checked.body.track.currentOffer.verifiedAt).toBe(offer.verifiedAt);
    expect(checked.body.track.lastCheckedAt).toBeTruthy();
  });
});
