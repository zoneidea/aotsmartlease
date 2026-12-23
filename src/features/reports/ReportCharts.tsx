"use client";
import { dataDateFormat, dataNumberFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";
const compact = dataNumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const month = dataDateFormat("en-GB", { month: "short", timeZone: "UTC" });
export function ReportBarChart({ data, vacancy = false }: { data: { period: string; value: number | null }[]; vacancy?: boolean }) {
 const { t: tr } = useI18n();

  const rows = data.filter((r): r is {period:string;value:number} => r.value !== null);
  if (!rows.length) return <p className="report-empty">{tr("No recorded months in this scope. Missing values remain unknown.")}</p>;
  const width = 640, height = 220, left = 48, bottom = 185, top = 24, max = Math.max(1, ...rows.map(r => r.value)) * 1.16, step = (width-left-14)/rows.length, bar = Math.min(40,step*.65);
  const y = (n:number) => bottom-(bottom-top)*n/max;
  return <div role="group" aria-label={(vacancy ? tr("Monthly vacancy trend") : tr("Monthly sample revenue"))} className="report-chart"><svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={(vacancy ? tr("Recorded vacant square metres by month") : tr("Recorded revenue by month"))}>
    {[0,1,2,3].map(i=><g key={i}><line x1={left} x2={width-14} y1={y(max*i/3)} y2={y(max*i/3)} className="chart-gridline"/><text x={left-8} y={y(max*i/3)+3} textAnchor="end" className="chart-axis">{compact.format(max*i/3)}</text></g>)}
    {rows.map((r,i)=>{const x=left+step*(i+.5);return <g key={r.period}><title>{r.period}: {r.value.toLocaleString()} {(vacancy ? "sqm" : "THB")}</title><rect className={`chart-bar ${i===rows.length-1?"chart-bar-current":""} ${vacancy?"report-vacancy-bar":""}`} x={x-bar/2} y={y(r.value)} width={bar} height={Math.max(0,bottom-y(r.value))} rx={4}/><text className="chart-value" x={x} y={y(r.value)-7} textAnchor="middle">{compact.format(r.value)}</text><text className="chart-axis" x={x} y={bottom+19} textAnchor="middle">{month.format(new Date(r.period+"-01T00:00:00Z"))}</text></g>;})}
  </svg></div>;
}
