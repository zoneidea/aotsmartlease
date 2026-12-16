import type { AdminData, DemoUser } from "./commercialDemo";
import { rolePermissions, roleReportIds, roleImportDatasets, permissionModules } from "./adminMaster";
export function userLocations(admin: AdminData, user: DemoUser) {
  const scope = user.accessScope;
  const unresolved = !scope && Boolean(user.scope && !/^all terminals$/i.test(user.scope));
  const buildings = admin.buildings.filter(b => !unresolved && (!scope || scope.kind === "all" || scope.kind === "terminal" && scope.terminalId === b.terminalId || (scope.kind === "building" || scope.kind === "floor") && scope.buildingId === b.id));
  return buildings.flatMap(b => b.floors.filter(f => scope?.kind !== "floor" || scope.floor === f).map(floor => ({ building: b.name, floor })));
}
export function effectiveAccess(admin: AdminData, userId: string) {
  const user = admin.users.find(u => u.id === userId), role = admin.roles.find(r => r.id === user?.role);
  if (!user || !user.enabled || !role) return { demo: true as const, userId, enabled: false, permissions: rolePermissions(), reportIds: [], importDatasets: [], locations: [], unresolvedLegacyScope: false };
  const reportIds = roleReportIds(role).filter(id => !user.reportIds || user.reportIds.includes(id));
  const importDatasets = roleImportDatasets(role).filter(id => !user.importDatasets || user.importDatasets.includes(id));
  const permissions = rolePermissions();
  for (const [key] of permissionModules) {
    const p = role.permissions[key], view = p.view && (key !== "reports" || reportIds.length > 0) && (key !== "imports" || importDatasets.length > 0);
    permissions[key] = { view, edit: view && p.edit, publish: view && p.publish, export: view && p.export };
  }
  return { demo: true as const, userId, enabled: true, permissions,
    reportIds, importDatasets,
    locations: userLocations(admin, user), unresolvedLegacyScope: !user.accessScope && Boolean(user.scope && !/^all terminals$/i.test(user.scope)) };
}
