"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import NumberField from "./NumberField";

export default function ViewerElevationControls({ label, value, onChange, resetLabel }: {
  label: string; value: number; onChange: (percent: number) => void; resetLabel?: string;
}) {
 const { t: tr } = useI18n();

  return <div className="property-group"><h3>{tr("Viewer elevation")}</h3>
    <NumberField label={label} value={value} min={0} step={10} suffix="%" onChange={next => onChange(Math.min(300, next))}/>
    <input type="range" aria-label={tr("{0} slider", [label])} min="0" max="300" step="10" value={Math.min(300, value)} onChange={event => onChange(Number(event.target.value))} style={{ width: "100%", accentColor: "#03a9f4" }}/>
    <small className="help-text">{tr("100% = standard height for all blocks and facilities; 0% = flat. Display only; the footprint stays fixed.")}</small>
    <div className="button-row"><button type="button" className="light-button" onClick={() => onChange(100)}>{resetLabel ?? tr("Default height")}</button><button type="button" className="light-button" onClick={() => onChange(0)}>{tr("Flat")}</button></div>
  </div>;
}
