import { leasePhase } from "./leaseLifecycle";
import type { DocumentData, SpaceChange } from "@/types/editor";
import type { Tenant } from "./commercialDemo";
import type { FloorPlanMock } from "./floorPlanMock";
import { contractLineage, knownSpaces } from "./spaceLineage";
import { spaceCodeKey } from "./spaceCodes";

export type SignedContract = {
  renewedFromId?:string; renewalRootId?:string;
  spaceCodes?:string[];
  signingSpaceIds?:string[];
  signingGeometry?:import("@/types/editor").Block[];
  id: string;
  spaceCode: string;
  contractNumber: string;
  tenantName: string;
  startDate: string;
  endDate: string;
  monthlyRentThb: number;
  areaSqm?: number; rentalRate?: number; companyName?: string;
  status: string;
};

export function floorContracts(plan: DocumentData, tenants: Tenant[], mock?: FloorPlanMock, asOf?: string): SignedContract[] {
  const records: SignedContract[] = tenants.map(tenant => ({
    id: tenant.id, renewedFromId: tenant.renewedFromId, renewalRootId: tenant.renewalRootId, spaceCode: tenant.spaceCode,spaceCodes:tenant.spaceCodes,signingSpaceIds:tenant.signingSpaceIds,signingGeometry:tenant.signingGeometry, contractNumber: tenant.contractNumber,
    tenantName: tenant.signingShopName || tenant.shopName || tenant.tenantName, startDate: tenant.startDate, endDate: tenant.endDate,
    areaSqm: tenant.areaSqm, rentalRate: tenant.rentalRate, companyName: tenant.signingTenantName ?? tenant.tenantName, monthlyRentThb: tenant.areaSqm * tenant.rentalRate, status: leasePhase(tenant, asOf),
  }));
  const spaces = new Map(Array.from(knownSpaces(plan).values(), space => [space.id, space.spaceCode]));
  for (const insight of mock?.spaces ?? []) {
    const code = spaces.get(insight.spaceId);
    if (!code) continue;
    for (const record of insight.leaseHistory) {
      if (!records.some(lease => lease.contractNumber && spaceCodeKey(lease.contractNumber) === spaceCodeKey(record.contractNumber))) {
        records.push({ ...record, spaceCode: code, status: "Expired" });
      }
    }
  }
  return records;
}

export function contractHistory(plan: DocumentData, records: SignedContract[], search = "") {
  const query = spaceCodeKey(search);
  return records.map(record => contractLineage(plan, record))
    .filter(entry => !query || entry.visited.has(query))
    .map(({ record, contractSpaceId, currentSpaceIds, history, visited }) => ({
      record, contractSpaceId, currentSpaceIds, history, relatedSpaceIds: [...visited],
    }));
}

export type ContractHistoryEntry = ReturnType<typeof contractHistory>[number];

export const changeSummary = (change: SpaceChange) =>
  `${change.kind === "merge" ? "Merge" : "Split"}: ${change.before.map(space => space.spaceCode).join(", ")} → ${change.after.map(space => space.spaceCode).join(", ")}${change.reverted ? " (undone)" : ""}`;
