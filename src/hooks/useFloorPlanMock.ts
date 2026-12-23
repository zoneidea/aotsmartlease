"use client";

import { useEffect, useState } from "react";
import { floorPlanMockSchema, type FloorPlanMock } from "@/lib/floorPlanMock";
import type { DocumentData } from "@/types/editor";
import { loadOperationalData } from "@/lib/operationalData";
import { apiPath, readApiJson } from "@/lib/apiTransport";

export function useFloorPlanMock(buildingId = "terminal-2", floorId = "floor-1", fullSample=false, plan?: DocumentData) {
  const [mock, setMock] = useState<FloorPlanMock>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const params = new URLSearchParams({ buildingId, floorId });if(fullSample)params.set("sample","full");
        const ledger = loadOperationalData(), operationalData = { ...ledger, batches: [] };
        const response = plan && (operationalData.revenue.length || operationalData.meters.length) ? await fetch(apiPath("/api/mock/floor-plan/spaces"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: { ...plan, background: null }, operationalData }), signal: controller.signal }) : await fetch(apiPath("/api/mock/floor-plan/spaces?") + params, { signal: controller.signal });
        if (!response.ok) return;
        const result = floorPlanMockSchema.safeParse(await readApiJson(response));
        if (!controller.signal.aborted && result.success &&
          result.data.buildingId === buildingId && result.data.floorId === floorId) setMock(result.data);
      } catch {
        // The saved plan and contract details remain usable without the demo fixtures.
      }
    }
    void load();
    return () => controller.abort();
  }, [buildingId, floorId,fullSample,plan]);
  return mock?.buildingId === buildingId && mock.floorId === floorId ? mock : undefined;
}
