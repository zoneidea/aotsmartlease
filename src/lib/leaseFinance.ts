import { z } from "zod";
import type { Tenant } from "./commercialDemo";
import type { RevenueRecord } from "./operationalData";
export const concessionRuleSchema = z.enum(["fixed-only", "max-share-minimum", "share-only", "minimum-only"]);
export const optionalMoney = z.number().finite().min(0).max(999999999.99).multipleOf(0.01).optional();
export const financialFields = { ptaxMonthlyThb: optionalMoney, tscMonthlyThb: optionalMoney, revenueSharePct: z.number().finite().min(0).max(100).multipleOf(0.01).optional(), concessionRule: concessionRuleSchema.optional() };
export const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function importedSalesForLease(tenant: Tenant, period: string, revenue: RevenueRecord[], tenants: Tenant[]) {
  if (tenant.startDate.slice(0,7)>period || tenant.endDate.slice(0,7)<period) return undefined;
  const codes = tenant.spaceCodes?.length ? tenant.spaceCodes : [tenant.spaceCode];
  const location = tenant.location ?? {building:"Terminal 2",floor:"Floor 1"};
  const same = (t:Tenant,r:RevenueRecord) => (t.location?.building??"Terminal 2")===r.building && (t.location?.floor??"Floor 1")===r.floor;
  const rows = revenue.filter(r=>r.period===period&&r.building===location.building&&r.floor===location.floor&&r.grossSalesThb!==undefined&&codes.some(c=>c.toUpperCase()===r.spaceCode.toUpperCase())&&
    (r.contractNumber?r.contractNumber.toUpperCase()===tenant.contractNumber.toUpperCase():tenants.filter(t=>same(t,r)&&(t.spaceCodes??[t.spaceCode]).some(c=>c.toUpperCase()===r.spaceCode.toUpperCase())&&t.startDate.slice(0,7)<=period&&t.endDate.slice(0,7)>=period).length===1));
  return codes.every(c=>rows.some(r=>r.spaceCode.toUpperCase()===c.toUpperCase()))?roundMoney(rows.reduce((n,r)=>n+r.grossSalesThb!,0)):undefined;
}
/** Current signed terms estimate. Reported invoices and historical snapshots are separate sources. */
export function leaseFinance(tenant: Tenant, grossSalesThb?: number) {
  const fixedRent = roundMoney(tenant.areaSqm * tenant.rentalRate);
  const minimum = tenant.minGuaranteeRate === undefined ? null : roundMoney(tenant.areaSqm * tenant.minGuaranteeRate);
  const share = tenant.revenueSharePct === undefined || grossSalesThb === undefined ? null : roundMoney(grossSalesThb * tenant.revenueSharePct / 100);
  let concession: number | null = null, appliedRule = "Missing contract rule";
  switch (tenant.concessionRule) {
    case "fixed-only": concession = 0; appliedRule = "Fixed only"; break;
    case "minimum-only": concession = minimum; appliedRule = minimum === null ? "Missing minimum guarantee" : "Minimum guarantee"; break;
    case "share-only": concession = share; appliedRule = share === null ? "Missing sales / share rate" : "% Revenue share"; break;
    case "max-share-minimum":
      if (share !== null && minimum !== null) { concession = Math.max(share, minimum); appliedRule = share >= minimum ? "% Revenue share" : "Minimum guarantee"; }
      else appliedRule = "Missing sales / share rate / minimum";
  }
  const missing = [tenant.concessionRule === undefined ? "Concession rule" : "", tenant.ptaxMonthlyThb === undefined ? "PTAX" : "", tenant.tscMonthlyThb === undefined ? "TSC" : "",
    ["max-share-minimum", "minimum-only"].includes(tenant.concessionRule ?? "") && minimum === null ? "Minimum guarantee" : "",
    ["max-share-minimum", "share-only"].includes(tenant.concessionRule ?? "") && share === null ? "Gross sales / revenue share %" : ""].filter(Boolean);
  const total = concession === null || tenant.ptaxMonthlyThb === undefined || tenant.tscMonthlyThb === undefined ? null : roundMoney(fixedRent + tenant.ptaxMonthlyThb + tenant.tscMonthlyThb + concession);
  return { fixedRent, ptax: tenant.ptaxMonthlyThb ?? null, tsc: tenant.tscMonthlyThb ?? null, minimum, share, grossSalesThb: grossSalesThb ?? null, concession, appliedRule, total, missing };
}
