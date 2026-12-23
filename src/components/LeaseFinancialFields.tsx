"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import type { Tenant } from "@/lib/commercialDemo";
export default function LeaseFinancialFields({ value, onChange }: { value: Tenant; onChange: (value: Tenant) => void }) {
 const { t: tr } = useI18n();

  const moneyFields = [["minGuaranteeRate", "Minimum guarantee (THB/sqm/month)"], ["ptaxMonthlyThb", "PTAX (THB/month)"], ["tscMonthlyThb", "TSC (THB/month)"], ["revenueSharePct", "Revenue share (%)"]] as const;
  return <fieldset className="lease-financial-fields"><legend>{tr("Contract financial terms")}</legend><p>{tr("Blank means unknown. Enter 0 only when the signed charge is zero. Calculations use the selected contract rule and imported monthly sales.")}</p><div className="demo-form-grid">
    {moneyFields.map(([key, label]) => <label key={key}>{tr(label)}<input type="number" min="0" max={key === "revenueSharePct" ? 100 : 999999999.99} step="0.01" value={value[key] ?? ""} onChange={e => onChange({ ...value, [key]: e.target.value === "" ? undefined : Number(e.target.value) })}/></label>)}
    <label>{tr("Concession calculation rule")}<select value={value.concessionRule ?? ""} onChange={e => onChange({ ...value, concessionRule: (e.target.value || undefined) as Tenant["concessionRule"] })}><option value="">{tr("Unknown / not supplied")}</option><option value="fixed-only">{tr("Fixed rent + PTAX + TSC only")}</option><option value="max-share-minimum">{tr("Fixed + PTAX + TSC + MAX(share, minimum)")}</option><option value="share-only">{tr("Fixed + PTAX + TSC + revenue share")}</option><option value="minimum-only">{tr("Fixed + PTAX + TSC + minimum")}</option></select></label>
  </div></fieldset>;
}
