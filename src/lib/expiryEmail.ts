import type { AdminData } from "./commercialDemo";
import type { CommercialWorkspace } from "./commercialWorkspace";
import type { EmailSettings } from "./adminSettings";
import { leaseDaysUntilEnd } from "./commercialWorkspace";
import { tenantMatchesLocation } from "./commercialDemo";
import { userLocations } from "./adminAccess";
import { businessDate } from "./planDomain";
import { z } from "zod";
import { traceSpace } from "./spaceLineage";
export const emailTokens = ["tier_label", "count", "days", "terminal_name", "space_id", "tenant_name"] as const;
export function nextEmailRun(settings: EmailSettings, now = new Date()) {
  if (!settings.enabled) return null;
  const today = businessDate(now);
  for (let n = 0; n < 40; n++) {
    const day = new Date(Date.parse(today + "T00:00:00Z") + n * 86400000), weekday = day.getUTCDay(), date = day.toISOString().slice(0, 10);
    if (settings.frequency === "weekdays" && (weekday === 0 || weekday === 6) || settings.frequency === "weekly" && weekday !== settings.weekday || settings.frequency === "monthly" && day.getUTCDate() !== settings.monthday) continue;
    const at = new Date(`${date}T${settings.time}:00+07:00`);
    if (at > now) return at.toISOString();
  }
  return null;
}
const escape = (value: unknown) => String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export function previewExpiryEmail(admin: AdminData, workspace: CommercialWorkspace, now = new Date()) {
  const s = admin.emailSettings, asOf = workspace.asOf ?? businessDate(now);
  const rules = [...admin.alerts].filter(r => r.enabled).sort((a, b) => a.days - b.days);
  const recipients = [...new Set([...s.to, ...s.cc, ...admin.users.filter(u => u.enabled && s.roleIds.includes(u.role) && z.email().safeParse(u.email).success).map(u => u.email)].map(e => e.toLowerCase()))];
  const candidates = workspace.tenants.flatMap(t => {
    const days = leaseDaysUntilEnd(t, asOf);
    if (days === null || days < 0) return [];
    const rule = rules.find(r => days <= r.days);
    if (!rule || !s.ruleIds.includes(rule.id) || t.expiryAlertDays && !t.expiryAlertDays.includes(rule.days)) return [];
    const plan = workspace.plans.find(p => tenantMatchesLocation(t, p.meta));
    if (!plan) return [];
    const currentSpace = (t.spaceCodes ?? [t.spaceCode]).flatMap(code => traceSpace(plan, code).currentSpaces).find(space => space.visible);
    const floorplanLink = `/floor-plan?${new URLSearchParams({ building: plan.meta.building, floor: plan.meta.floor })}${currentSpace ? `#space=${encodeURIComponent(currentSpace.id)}` : ""}`;
    return [{ tenantId: t.id, spaceId: t.spaceCode, tenant: t.shopName, contractNumber: t.contractNumber, expiryDate: t.endDate, monthlyRent: t.areaSqm * t.rentalRate, floorplanLink, building: plan.meta.building, floor: plan.meta.floor, tier: rule.label, ruleId: rule.id, days }];
  });
  const columns = { spaceId: s.language === "th" ? "รหัสพื้นที่" : "Space ID", tenant: s.language === "th" ? "ผู้เช่า" : "Tenant", contractNumber: s.language === "th" ? "เลขสัญญา" : "Contract No.", expiryDate: s.language === "th" ? "วันหมดอายุ" : "Expiry", monthlyRent: s.language === "th" ? "ค่าเช่าคงที่/เดือน" : "Fixed rent / mo.", floorplanLink: s.language === "th" ? "แผนผัง" : "Floor plan" };
  const render = (rows: typeof candidates) => {
    const labels = [...new Set(rows.map(r => r.tier))].join(", ") || (s.language === "th" ? "ไม่มีสัญญาใกล้หมดอายุ" : "No expiring contracts");
    const values = { tier_label: labels, count: String(rows.length), days: String(Math.max(0, ...rules.filter(r => s.ruleIds.includes(r.id)).map(r => r.days))), terminal_name: [...new Set(rows.map(r => r.building))].join(", ") || "DMK", space_id: rows.map(r => r.spaceId).join(", "), tenant_name: rows.map(r => r.tenant).join(", ") };
    const expand = (value: string) => value.replace(/\{\{([a-z_]+)\}\}/g, (token, key: string) => values[key as keyof typeof values] ?? token);
    const subject = expand(s.subject).replace(/[\r\n]+/g, " ").slice(0, 240), message = expand(s.message);
    const text = [subject, "DEMO PREVIEW - no email has been sent", message, s.columns.map(c => columns[c]).join(" | "), ...rows.map(r => s.columns.map(c => r[c]).join(" | "))].join("\n");
    const html = `<!doctype html><html lang="${s.language}"><meta charset="utf-8"><style>body{font:13px Arial;color:#173956;padding:20px}h2{color:#03a9f4}table{border-collapse:collapse;width:100%;font-size:11px}th{background:#03a9f4;color:white}td,th{padding:9px;text-align:left;border-bottom:1px solid #e3edf4;overflow-wrap:anywhere}.demo{color:#9a3412;background:#fff5e8;padding:10px}</style><h2>${escape(subject)}</h2><p class="demo">DEMO PREVIEW — no email has been sent</p><p>${escape(message).replace(/\n/g, "<br>")}</p><table><thead><tr>${s.columns.map(c => `<th>${escape(columns[c])}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${s.columns.map(c => `<td>${c === "floorplanLink" ? `<a href="${escape(r.floorplanLink)}" target="_blank" rel="noopener noreferrer">View ${escape(r.spaceId)}</a>` : escape(c === "monthlyRent" ? r[c].toLocaleString("en-US") : r[c])}</td>`).join("")}</tr>`).join("")}</tbody></table><p>${rows.length} contracts · ${asOf} · Asia/Bangkok</p></html>`;
    return { subject, html, text, rows };
  };
  // Explicit To/CC are configured workspace recipients. Role recipients receive only their location scope.
  const deliveries = recipients.map(address => {
    const explicit = [...s.to, ...s.cc].some(e => e.toLowerCase() === address);
    const members = admin.users.filter(u => u.enabled && u.email.toLowerCase() === address && s.roleIds.includes(u.role));
    const locations = members.flatMap(u => userLocations(admin, u));
    const rows = explicit ? candidates : candidates.filter(r => locations.some(l => l.building === r.building && l.floor === r.floor));
    return { recipient: address, ...render(rows) };
  });
  return { demo: true as const, sent: false as const, delivery: "simulated" as const, asOf, headers: { senderName: s.senderName, replyTo: s.replyTo || null, importance: s.priority }, nextRunAt: nextEmailRun(s, now), recipients, deliveries, ...render(candidates), pdfAttachment: s.format === "html-pdf" ? "DEMO attachment requested; no PDF/email delivery job is run" : null };
}
