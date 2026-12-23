import { describe, expect, it } from "vitest";
import fs from "node:fs";
import crypto from "node:crypto";
import baseline from "../../data/seed/demo-v2-baseline.json";
import assets from "../../data/seed/reference-plan-assets.json";
import { demoPlan, historicalMetrics, locationCatalog, sampleInsights, sampleTenants, sampleTenantsForPlans } from "./demoDataset";
import { referenceLayouts } from "./referencePlans";
import { mergeSpaces, splitSpaceGeometry } from "./spaceLineage";
import type { DocumentData } from "@/types/editor";

describe("supplied reference plans", () => {
  it("starts every sample scope and export/SQL seed at 100% without footprint-based heights", () => {
    const documents = locationCatalog.map(scope => demoPlan(scope.building, scope.floor, true)!);
    expect(documents).toHaveLength(8);
    for (const doc of documents) {
      expect(doc.blocks.length).toBeGreaterThan(0);
      expect(doc.blocks.every(block => block.geometry.extrusionHeight === 22)).toBe(true);
      expect(doc.facilities?.every(facility => (facility.elevationPct ?? 100) === 100) ?? true).toBe(true);
    }
    for (const file of ["data/seed/full-demo-workspace.json", "docs/database/demo-seed.sql"]) {
      const heights = [...fs.readFileSync(file, "utf8").matchAll(/"(?:extrusionHeight|displayExtrusionPlanUnits)"\s*:\s*([\d.e+-]+)/g)].map(match => Number(match[1]));
      expect(heights.length).toBeGreaterThan(187);
      expect(new Set(heights)).toEqual(new Set([22]));
    }
  });
  it("retains the exact images and embeds both Floor 3 panels in a portable SVG", () => {
    for (const asset of assets.images) {
      const bytes = fs.readFileSync(`public${asset.url}`);
      expect(crypto.createHash("sha256").update(bytes).digest("hex")).toBe(asset.sha256);
    }
    const svg = fs.readFileSync("public/plans/terminal-2-floor-3-reference.svg", "utf8");
    expect(svg.match(/href="data:image\/png;base64,/g)).toHaveLength(2);
    expect(svg).toContain('x="3236" y="60"');
  });
  it("maps every room to its drawing coordinates including Floor 3 panel offsets", () => {
    for (const [id, layout] of Object.entries(referenceLayouts)) {
      const scope = locationCatalog.find(l => l.id === id)!;
      const plan = demoPlan(scope.building, scope.floor, true)!;
      expect(plan.background?.dataUrl).toBe(layout.image);
      expect(plan.background?.realSizeM).toBeUndefined();
      expect(plan.blocks).toHaveLength(layout.rooms.length);
      layout.rooms.forEach((room, i) => {
        const panel = layout.panels?.find(p => p.id === room.source);
        const x = room.rect?.[0] ?? Math.min(...room.points!.map(p => p[0]));
        const y = room.rect?.[1] ?? Math.min(...room.points!.map(p => p[1]));
        expect(plan.blocks[i].geometry.x).toBe(x + (panel?.x ?? 0));
        expect(plan.blocks[i].geometry.y).toBe(y + (panel?.y ?? 0));
        expect(plan.blocks[i].drawingCode).toBe(room.drawingCode);
        expect(plan.blocks[i].rentableAreaSqm).toBe(room.drawingAreaSqm);
      });
    }
  });
  it("leaves Bus Gate and Floor 1 geometry, contracts and backgrounds unchanged", () => {
    for (const id of ["t2-bus", "t2-main-f1"]) {
      const scope = locationCatalog.find(l => l.id === id)!;
      const old = baseline.plans.find(p => p.meta.locationId === id)!;
      const plan = demoPlan(scope.building, scope.floor, true)!;
      expect(plan.blocks).toEqual(old.blocks);
      expect(plan.background).toEqual(old.background);
      if (id === "t2-bus") expect(sampleTenants(true).filter(t => t.location?.floor === scope.floor)).toEqual(baseline.tenants.filter(t => t.location?.floor === scope.floor));
    }
  });
  it("keeps old v2 signing areas, geometry and historical amounts when loading saved drafts", () => {
    const old = baseline.plans.find(p => p.meta.locationId === "t2-main-f3") as DocumentData;
    expect(sampleTenantsForPlans([old])).toEqual(baseline.tenants.filter(t => t.location?.floor === old.meta.floor));
    expect(historicalMetrics([old]).find(h => h.locationId === old.meta.locationId)?.periods[1].billedThb).not.toBe(historicalMetrics().find(h => h.locationId === old.meta.locationId)?.periods[1].billedThb);
  });
  it("reconciles per-space revenue with floor billed snapshots without duplicating multi-space rent", () => {
    for (const id of Object.keys(referenceLayouts)) {
      const scope = locationCatalog.find(l => l.id === id)!;
      const insights = sampleInsights(scope.building, scope.floor)!;
      const history = historicalMetrics().find(h => h.locationId === id)!;
      for (const month of history.periods) {
        expect(insights.spaces.reduce((n, s) => n + (s.revenue.find(r => r.period === month.period)?.amountThb ?? 0), 0)).toBeCloseTo(month.billedThb);
      }
    }
  });
  it("drops drawing identity for new merge/split shapes and restores it on exact restoration", () => {
    const p = demoPlan("Terminal 2", "Floor 3", true)!;
    const before = p.blocks.slice(0, 2);
    const m = mergeSpaces(p, before.map(b => b.spaceCode), { actor: "Test", reason: "Combine" });
    expect(m.change.after[0].drawingCode).toBeUndefined();
    expect(m.change.after[0].drawingAreaSqm).toBeUndefined();
    const split = splitSpaceGeometry(m.plan, m.change.after[0].spaceCode, { restore: true }, { actor: "Test", reason: "Restore" });
    for (const b of before) expect(split.plan.blocks.find(s => s.id === b.id)?.drawingCode).toBe(b.drawingCode);
  });
});
