"use client";

import { useCallback, useEffect, useState } from "react";
import { languageStorageKey } from "@/i18n/preference";
import { commercialDemo, seedAdmin } from "@/lib/commercialDemo";
import { storedFloorPlans } from "@/repositories/editorRepository";
import type { PlanLocation } from "@/lib/floorPlanApi";

export function useAdminMaster() {
  const [admin, setAdmin] = useState(seedAdmin);
  const [savedLocations, setSavedLocations] = useState<PlanLocation[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const reload = useCallback(() => {
    try {
      setAdmin(commercialDemo.loadAdmin());
      setSavedLocations(storedFloorPlans().map(({ meta: { building, floor } }) => ({ building, floor })));
      setError(""); setReady(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read workspace settings."); setReady(false);
    }
  }, []);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key !== languageStorageKey && (event.key === null || event.key.startsWith("dmk-"))) reload(); };
    reload();
    window.addEventListener("storage", onStorage);
    window.addEventListener("dmk-workspace-change", reload);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("dmk-workspace-change", reload);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  return { admin, savedLocations, ready, reload, error };
}
