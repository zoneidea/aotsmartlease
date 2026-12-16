import { afterEach, describe, expect, it, vi } from "vitest";
import { readVersions } from "@/repositories/editorRepository";
import { blankFloorDocument } from "./seed";
import { createVersion, emptyVersions } from "./planVersions";
import { prepareAudit } from "./demoAudit";

afterEach(() => vi.unstubAllGlobals());

describe("saved plan history recovery", () => {
  it("records the audit entry when randomUUID is unavailable", () => {
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
    vi.stubGlobal("localStorage", { getItem: () => null });
    const [entry] = JSON.parse(prepareAudit([{ area: "Editor", action: "Created version", target: "Floor 1" }]));
    expect(entry.id).toMatch(/^[0-9a-f]{32}$/);
    expect(entry.action).toBe("Created version");
  });
  it("reads an intact history without changing saved snapshots", () => {
    const plan = blankFloorDocument("Terminal 2", "Floor 2");
    const state = createVersion(emptyVersions(), plan, "version", "Initial", "operation-1", "2026-12-15");
    const raw = JSON.stringify(state);
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => raw, setItem });
    expect(readVersions(plan.meta)).toEqual(state);
    expect(setItem).not.toHaveBeenCalled();
  });
  it.each(["not json", '{"schemaVersion":1,"versions":[]}', '{"schemaVersion":1,"versions":[{"id":"broken"}],"operations":{}}'])("rejects damaged history without rewriting it: %s", raw => {
    const setItem = vi.fn(), removeItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => raw, setItem, removeItem });
    expect(() => readVersions({ building: "Terminal 2", floor: "Floor 1" })).toThrow(/kept unchanged/);
    expect(setItem).not.toHaveBeenCalled(); expect(removeItem).not.toHaveBeenCalled();
  });
  it("does not accept another floor's snapshots as this floor's history", () => {
    const state = createVersion(emptyVersions(), blankFloorDocument("Terminal 2", "Floor 2"), "version", "Other floor", "operation-1", "2026-12-15");
    vi.stubGlobal("localStorage", { getItem: () => JSON.stringify(state) });
    expect(() => readVersions({ building: "Terminal 2", floor: "Floor 1" })).toThrow(/kept unchanged/);
  });
});
