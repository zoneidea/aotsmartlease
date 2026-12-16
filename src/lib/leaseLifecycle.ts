import type { Tenant } from "./commercialDemo";
import { businessDate } from "./planDomain";

export function leasePhase(t: Tenant, asOf = businessDate()) {
  if (t.contractStatus === "Expired" || t.endDate && t.endDate < asOf) return "Expired";
  if (t.startDate && t.startDate > asOf && (t.renewedFromId || t.contractStatus !== "Pending")) return "Scheduled";
  return t.contractStatus;
}
export const leaseOperational = (t: Tenant, asOf = businessDate()) => !["Scheduled", "Expired"].includes(leasePhase(t, asOf));
export const leaseEarning = (t: Tenant, asOf = businessDate()) => ["Active", "Expiring"].includes(leasePhase(t, asOf));
export function leaseStatus(t: Tenant, asOf = businessDate()): "Occupied" | "On Process" | "Vacant" {
  return leaseEarning(t, asOf) ? "Occupied" : leaseOperational(t, asOf) ? "On Process" : "Vacant";
}
export function addLeaseYears(date: string, years: number) {
  const source = new Date(`${date}T00:00:00Z`), month = source.getUTCMonth();
  source.setUTCFullYear(source.getUTCFullYear() + years);
  if (source.getUTCMonth() !== month) source.setUTCDate(0);
  return source.toISOString().slice(0, 10);
}
export const nextLeaseDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
