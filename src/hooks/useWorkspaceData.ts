"use client";

import { useCallback, useEffect, useState } from "react";
import { languageStorageKey } from "@/i18n/preference";
import { commercialDemo, seedAdmin, type AdminData, type Tenant } from "@/lib/commercialDemo";
import { storedFloorPlans } from "@/repositories/editorRepository";
import type { DocumentData } from "@/types/editor";

/** All-floor local inputs for resource APIs; no implicit Floor 1 geometry request. */
export function useWorkspaceData() {
  const [state, setState] = useState<{ documents: DocumentData[]; tenants: Tenant[]; admin: AdminData; ready: boolean; error: string }>({
    documents: [], tenants: [], admin: seedAdmin, ready: false, error: "",
  });
  const reload = useCallback(() => {
    try {
      setState({ documents: storedFloorPlans(), tenants: commercialDemo.loadTenants(), admin: commercialDemo.loadAdmin(), ready: true, error: "" });
    } catch (cause) {
      setState(previous => ({ ...previous, ready: true, error: cause instanceof Error ? cause.message : "Could not read the local workspace." }));
    }
  }, []);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => { if (event.key !== languageStorageKey && (event.key === null || event.key.startsWith("dmk-"))) reload(); };
    reload();
    window.addEventListener("dmk-workspace-change", reload);
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("dmk-workspace-change", reload);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);
  return { ...state, reload };
}
