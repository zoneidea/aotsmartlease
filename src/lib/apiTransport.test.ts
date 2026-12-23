import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiResponseError, fetchReadOnlyJson, readApiJson } from "./apiTransport";

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("API response diagnostics and read-only recovery", () => {
  it("reports upstream HTML with HTTP status and request ID, without exposing its body", async () => {
    const response = new Response("<!DOCTYPE html><p>private diagnostic</p>", { status: 502, headers: { "Content-Type": "text/html", "cf-ray": "abc123-BKK" } });
    const error = await readApiJson(response).catch(error => error);
    expect(error).toBeInstanceOf(ApiResponseError);
    expect(error.message).toContain("HTTP 502; request abc123-BKK");
    expect(error.message).not.toMatch(/private diagnostic|Unexpected token/);
  });
  it("rejects HTML fallback even when HTTP status is 200", async () => {
    await expect(readApiJson(new Response("<!DOCTYPE html>", { headers: { "Content-Type": "text/html" } }))).rejects.toThrow("HTTP 200");
  });
  it("preserves structured domain errors and accepts JSON media type parameters", async () => {
    await expect(readApiJson(Response.json({ error: { message: "Space ID is reserved" } }, { status: 409 }))).rejects.toThrow("Space ID is reserved (HTTP 409)");
    await expect(readApiJson(new Response('{"demo":true}', { headers: { "Content-Type": "Application/JSON; charset=utf-8" } }))).resolves.toEqual({ demo: true });
    await expect(readApiJson(new Response('{"title":"ok"}', { headers: { "Content-Type": "application/problem+json" } }))).resolves.toEqual({ title: "ok" });
  });
  it("diagnoses invalid JSON and unexpected response shapes", async () => {
    await expect(readApiJson(new Response("<html>", { headers: { "Content-Type": "application/json" } }))).rejects.toThrow("invalid JSON");
    for (const body of [null, [], "oops"]) await expect(readApiJson(Response.json(body))).rejects.toThrow("unexpected JSON shape");
  });
  it("retries a transient read once using the same submitted workspace", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockResolvedValueOnce(new Response("busy", { status: 503 })).mockResolvedValueOnce(Response.json({ demo: true }));
    vi.stubGlobal("fetch", fetch);
    const init = { method: "POST", body: '{"workspace":{"plans":[]}}' };
    const result = fetchReadOnlyJson("/api/mock/commercial/analytics", init);
    await vi.runAllTimersAsync();
    await expect(result).resolves.toEqual({ demo: true });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1]).toEqual(["/api/mock/commercial/analytics", init]);
  });
  it("caps retries after network failures", async () => {
    vi.useFakeTimers();
    const fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch")); vi.stubGlobal("fetch", fetch);
    const result = expect(fetchReadOnlyJson("/api/mock/commercial/dashboard")).rejects.toThrow("Failed to fetch");
    await vi.runAllTimersAsync(); await result;
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("does not retry authentication, validation, or successful HTML fallback responses", async () => {
    for (const status of [200, 400, 401, 403, 409, 422]) {
      const fetch = vi.fn().mockResolvedValue(new Response("<html>", { status })); vi.stubGlobal("fetch", fetch);
      await expect(fetchReadOnlyJson("/api/mock/commercial/analytics")).rejects.toBeInstanceOf(ApiResponseError);
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  });
  it("cancels backoff without a second request", async () => {
    vi.useFakeTimers();
    const controller = new AbortController(), fetch = vi.fn().mockResolvedValue(new Response("busy", { status: 502 })); vi.stubGlobal("fetch", fetch);
    const result = expect(fetchReadOnlyJson("/api/mock/commercial/analytics", { signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(0); controller.abort();
    await vi.runAllTimersAsync(); await result; expect(fetch).toHaveBeenCalledTimes(1);
  });
});
