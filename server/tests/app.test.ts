import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";

const app = createApp(loadEnv({ NODE_ENV: "test", CORS_ORIGINS: "http://localhost:3000" }));

describe("API basics", () => {
  it("GET /api/health returns ok", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, data: { status: "ok" } });
  });

  it("unknown routes return a consistent 404 body", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ ok: false, error: { code: "NOT_FOUND", message: "Route not found." } });
  });

  it("malformed JSON returns 400 without leaking internals", async () => {
    const res = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.ok).toBe(false);
    expect(JSON.stringify(res.body)).not.toMatch(/at .*\.ts/);
  });
});
