import catalog from "../../data/seed/location-catalog.json";
import { z } from "zod";
import { reportIdSchema, reportCatalog } from "./reportCatalog";
import type { PlanLocation } from "./floorPlanApi";

const name = z.string().trim().min(1).max(80);
export const hexColor = z.string().regex(/^#[0-9a-f]{6}$/i);
export const zoneSchema = z.object({ name, fill: hexColor, edge: hexColor });
export const alertSchema = z.object({
  id: name, label: name, days: z.number().int().min(1).max(365),
  color: hexColor, channel: name, enabled: z.boolean(),
});
export const terminalSchema = z.object({ id: name, name });
export const buildingSchema = z.object({ id: name, terminalId: name, name, code: name, floors: z.array(name) });
export const permissionModules = [
  ["dashboard", "Executive Dashboard", "Review shared commercial indicators and forecasts"],
  ["editor", "Floorplan Editor", "Draw, resize and publish floor plans"],
  ["viewer", "Floorplan Viewer & Space Detail", "Inspect spaces, utilities and expiry alerts"],
  ["tenants", "Tenants & Lease Contracts", "Manage tenants and contracts"],
  ["reports", "Report & Revenue Analytics", "Review occupancy, billing and exports"],
  ["imports", "Data Import (Excel / CSV)", "Validate and import operational datasets"],
  ["admin", "System Administration", "Manage master settings and audit records"],
] as const;
export const permissionActions = [["view", "View"], ["edit", "Create / Edit"], ["publish", "Approve / Publish"], ["export", "Delete / Export"]] as const;
const permissions = z.object({ view: z.boolean(), edit: z.boolean(), publish: z.boolean(), export: z.boolean() });
export const importDatasetSchema = z.enum(["Tenants_Contracts", "Monthly_Revenue", "Utility_Meters"]);
export const importDatasets = importDatasetSchema.options;
const moduleKey = z.enum(["dashboard", "editor", "viewer", "tenants", "reports", "imports", "admin"]);
const emptyPermission = { view: false, edit: false, publish: false, export: false };
export const roleSchema = z.preprocess(raw => {
  if (!raw || typeof raw !== "object" || !("permissions" in raw)) return raw;
  const r = raw as { id?: string; permissions: Record<string, typeof emptyPermission> };
  if (!r.permissions || typeof r.permissions !== "object") return raw;
  const fullAdmin = r.id === "Admin" && Object.values(r.permissions.admin ?? {}).every(Boolean) && r.permissions.admin?.edit;
  return { ...r, permissions: { dashboard: { ...emptyPermission, view: r.permissions.reports?.view ?? false }, imports: fullAdmin ? { view: true, edit: true, publish: true, export: true } : { ...emptyPermission }, ...r.permissions } };
}, z.object({ id: name, name, permissions: z.record(moduleKey, permissions), reportIds: z.array(reportIdSchema).max(11).optional(), importDatasets: z.array(importDatasetSchema).max(3).optional() }));

export type Zone = z.infer<typeof zoneSchema>;
export type AlertRule = z.infer<typeof alertSchema>;
export type Terminal = z.infer<typeof terminalSchema>;
export type Building = z.infer<typeof buildingSchema>;
export type RoleGroup = z.infer<typeof roleSchema>;

export function rolePermissions(view = false, edit = false, publish = false, canExport = false): RoleGroup["permissions"] {
  const rule = { view, edit, publish, export: canExport };
  return { dashboard: { ...rule }, imports: { ...rule }, editor: { ...rule }, viewer: { ...rule }, tenants: { ...rule }, reports: { ...rule }, admin: { ...rule } };
}
export const roleReportIds = (role: RoleGroup) => role.permissions.reports.view ? role.reportIds ?? reportCatalog.map(r => r.id) : [];
export const roleImportDatasets = (role: RoleGroup) => role.permissions.imports.view ? role.importDatasets ?? importDatasets : [];

export const defaultRoles: RoleGroup[] = [
  { id: "Admin", name: "Admin 1 (Full Access)", permissions: rolePermissions(true, true, true, true) },
  { id: "Leasing", name: "Leasing Manager", permissions: {
    ...rolePermissions(true), tenants: { view: true, edit: true, publish: false, export: true }, imports: { view: true, edit: true, publish: false, export: true },
  } },
  { id: "Editor", name: "CAD Editor", permissions: {
    ...rolePermissions(true), imports: rolePermissions().imports, editor: { view: true, edit: true, publish: true, export: true },
  } },
  { id: "Viewer", name: "Executive Viewer", permissions: { ...rolePermissions(true), imports: rolePermissions().imports } },
];
export const defaultZones: Zone[] = [
  { name: "Retail", fill: "#d6e2bc", edge: "#70873d" },
  { name: "F&B", fill: "#ffffcb", edge: "#e26808" },
  { name: "Bank", fill: "#fbcced", edge: "#d823ac" },
  { name: "Service", fill: "#c4d8ef", edge: "#006ebf" },
  { name: "Lounge", fill: "#a7ffe9", edge: "#00c5c5" },
  { name: "Others", fill: "#dfe8f2", edge: "#63788d" },
];
export const defaultAlerts: AlertRule[] = [
  { id: "critical", label: "Critical Tier", days: 30, color: "#dc2837", enabled: true, channel: "Viewer highlight" },
  { id: "warning", label: "Warning Tier", days: 60, color: "#e57b1c", enabled: true, channel: "Viewer highlight" },
  { id: "notice", label: "Notice Tier", days: 90, color: "#b58316", enabled: true, channel: "Viewer highlight" },
];
export const defaultTerminals: Terminal[] = [{ id: "t2", name: "Terminal 2" }, { id: "t1", name: "Terminal 1" }];
export const defaultBuildings: Building[] = [
  { id: "t2-main", terminalId: "t2", name: "Terminal 2", code: "T2-MAIN", floors: catalog.map(l=>l.floor) },
  { id: "t1-main", terminalId: "t1", name: "Terminal 1", code: "T1-MAIN", floors: [] },
];
export const seededLocations: PlanLocation[] = catalog.map(({building,floor})=>({building,floor}));

export function registeredLocations(buildings: readonly Building[]): PlanLocation[] {
  return [...new Map([...catalog.map(({building,floor})=>({building,floor})),...buildings.flatMap(building => building.floors.map(floor => ({ building: building.name, floor })))].map(l=>[l.building+":"+l.floor,l])).values()];
}

export function terminalName(building: string, buildings: readonly Building[], terminals: readonly Terminal[]) {
  const id = buildings.find(item => item.name === building)?.terminalId;
  return terminals.find(terminal => terminal.id === id)?.name ?? building;
}
