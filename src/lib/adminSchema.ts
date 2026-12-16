import { z } from "zod";
import { defaultRoles, defaultZones, defaultAlerts, defaultTerminals, defaultBuildings, roleSchema, zoneSchema, alertSchema, terminalSchema, buildingSchema } from "./adminMaster";
import { userSchema, emailSettingsSchema, defaultEmailSettings } from "./adminSettings";
export const adminSchema = z.preprocess(raw => {
  if (!raw || typeof raw !== "object" || "emailSettings" in raw) return raw;
  const data = raw as { alerts?: { id: string }[] };
  return { ...data, emailSettings: { ...defaultEmailSettings, ruleIds: (Array.isArray(data.alerts) ? data.alerts : defaultAlerts).map(r => r.id) } };
}, z.object({
  companyName: z.string().trim().min(1), defaultRate: z.number().nonnegative(), expiryDays: z.number().int().min(1).max(365),
  roles: z.array(roleSchema).min(1).default(defaultRoles), zones: z.array(zoneSchema).min(1).default(defaultZones), alerts: z.array(alertSchema).default(defaultAlerts), terminals: z.array(terminalSchema).default(defaultTerminals), buildings: z.array(buildingSchema).default(defaultBuildings), users: z.array(userSchema), emailSettings: emailSettingsSchema.default(defaultEmailSettings),
}));
