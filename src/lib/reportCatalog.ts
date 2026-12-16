import { z } from "zod";
export const reportIdSchema = z.enum(["overview", "revenue", "zoning", "concession", "occupancy", "vacancy", "expiry", "history", "audit", "utilities", "quality"]);
export type ReportId = z.infer<typeof reportIdSchema>;
export const reportCatalog = [
  { id: "overview", label: "Executive Overview", group: "Summary", source: "TOR 4.7.4.1" },
  { id: "revenue", label: "12M Revenue & Forecast", group: "Revenue & Financial", source: "TOR 4.7.4.2(1)" },
  { id: "zoning", label: "Zoning & Tenant", group: "Revenue & Financial", source: "Survey 3.3.1" },
  { id: "concession", label: "Rent vs. % Rev Share", group: "Revenue & Financial", source: "Survey 3.2.1" },
  { id: "occupancy", label: "Occupancy Rate", group: "Space & Lease Risk", source: "TOR 4.7.4.2(2)" },
  { id: "vacancy", label: "Vacant Space & 12M Trend", group: "Space & Lease Risk", source: "TOR 4.7.4.2(2)" },
  { id: "expiry", label: "Expiring 30/60/90d", group: "Space & Lease Risk", source: "TOR 4.7.4.2(3), Survey 3.2.2" },
  { id: "history", label: "Space & Tenant History", group: "Space & Lease Risk", source: "TOR 4.7.3.3" },
  { id: "audit", label: "Audit Log (90+ Days)", group: "System & Compliance", source: "TOR 4.7.8" },
  { id: "utilities", label: "Utility Meter Readings", group: "System & Compliance", source: "Existing operational import model" },
  { id: "quality", label: "Data Quality & Coverage", group: "System & Compliance", source: "TOR 4.7.6 validation; source reconciliation" },
] as const;
export const analyticsFiltersSchema = z.object({
  building: z.string().max(100).default("Terminal 2"), floor: z.string().max(100).default("all"),
  year: z.number().int().min(2000).max(2100).optional(), period: z.enum(["ytd", "year", "12m", "q1", "q2", "q3", "q4"]).default("ytd"),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(), query: z.string().trim().max(200).default(""), zoning: z.string().max(80).default(""),
  status: z.enum(["", "Occupied", "Vacant", "On Process"]).default(""), expiryTier: z.enum(["", "30", "60", "90"]).default(""),
  billingRule: z.string().max(80).default(""), transition: z.enum(["", "merge", "split", "restored", "new-operator", "renewal", "unknown"]).default(""),
  auditModule: z.string().max(80).default(""), auditAction: z.string().max(100).default(""), auditDays: z.enum(["30", "90", "all"]).default("90"),
  occupancyBand: z.enum(["", "below80", "80plus", "full"]).default(""), sort: z.enum(["asc", "desc"]).default("asc"),
});
export type AnalyticsFilters = z.input<typeof analyticsFiltersSchema>;
