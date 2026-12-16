import { z } from "zod";
import { reportIdSchema } from "./reportCatalog";
import { importDatasetSchema } from "./adminMaster";
const email = z.email().max(254);
export const accessScopeSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("all") }),
  z.object({ kind: z.literal("terminal"), terminalId: z.string().min(1) }),
  z.object({ kind: z.literal("building"), buildingId: z.string().min(1) }),
  z.object({ kind: z.literal("floor"), buildingId: z.string().min(1), floor: z.string().min(1) }),
]);
export const userSchema = z.object({ id: z.string(), name: z.string().trim().min(1).max(120), email: z.string().trim().min(1).max(254), role: z.string().min(1), enabled: z.boolean(), scope: z.string().optional(), accessScope: accessScopeSchema.optional(), reportIds: z.array(reportIdSchema).max(11).optional(), importDatasets: z.array(importDatasetSchema).max(3).optional() });
export type DemoUser = z.infer<typeof userSchema>;
export const emailColumns = ["spaceId", "tenant", "contractNumber", "expiryDate", "monthlyRent", "floorplanLink"] as const;
export const emailSettingsSchema = z.object({
  enabled: z.boolean(), to: z.array(email).max(100), cc: z.array(email).max(100), roleIds: z.array(z.string()).max(100),
  frequency: z.enum(["daily", "weekdays", "weekly", "monthly"]), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), timezone: z.literal("Asia/Bangkok"),
  weekday: z.number().int().min(0).max(6), monthday: z.number().int().min(1).max(28), ruleIds: z.array(z.string()).max(100),
  senderName: z.string().trim().min(1).max(120).refine(v => !/[\r\n]/.test(v), "Sender must be one line"), replyTo: z.union([email, z.literal("")]),
  format: z.enum(["html", "text", "html-pdf"]), language: z.enum(["en", "th"]), priority: z.enum(["normal", "high"]),
  subject: z.string().trim().min(1).max(240).refine(v => !/[\r\n]/.test(v), "Subject must be one line"), message: z.string().max(4000),
  columns: z.array(z.enum(emailColumns)).min(1).max(6),
});
export type EmailSettings = z.infer<typeof emailSettingsSchema>;
export const defaultEmailSettings: EmailSettings = { enabled: false, to: [], cc: [], roleIds: [], frequency: "weekdays", time: "08:00", timezone: "Asia/Bangkok", weekday: 1, monthday: 1, ruleIds: ["critical", "warning", "notice"], senderName: "DMK Space Alerts", replyTo: "", format: "html", language: "en", priority: "normal", subject: "[DMK Alert] {{tier_label}}: {{count}} contracts expiring within {{days}} days", message: "Dear Leasing & Operations Team,\nThe following commercial leases are approaching expiry and require review.", columns: ["spaceId", "tenant", "contractNumber", "expiryDate", "floorplanLink"] };
