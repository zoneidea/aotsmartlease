"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { Copy, Maximize2, Pentagon, RotateCw, Save, Trash2, ScanLine } from "lucide-react";
import { useState } from "react";
import FacilityShapeDialog from "./FacilityShapeDialog";
import { Button } from "@/components/ui/button";
import { facilitySymbols, facilityTypes, type FacilitySymbol, type FacilityType } from "@/lib/facilitySymbols";
import { useEditorStore } from "@/stores/editorStore";
import type { Facility } from "@/types/editor";
import NumberField from "./NumberField";
import ViewerElevationControls from "./ViewerElevationControls";

const types = Object.keys(facilityTypes) as FacilityType[];

function SymbolSelect({ type, value, onChange }: {
  type: FacilityType;
  value: FacilitySymbol;
  onChange: (value: FacilitySymbol) => void;
}) {
 const { t: tr } = useI18n();

  const symbols = facilityTypes[type].symbols;
  if (symbols.length === 1) return null;
  const label = type === "escalator" ? tr("Direction") : tr("Symbol");
  return <label className="field-label">
    {label}
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value as FacilitySymbol)}>
      {symbols.map(symbol => <option key={symbol} value={symbol}>{tr(facilitySymbols[symbol].label)}</option>)}
    </select>
  </label>;
}

export function FacilityTools() {
 const { t: tr } = useI18n();

  const { mode, tool, placement, setFacilityPlacement, doc, selectedId, setSelected, setTool } = useEditorStore();
  const [shapeMode, setShapeMode] = useState<"trace" | "preset" | null>(null);
  const drawingBoundary = tool === "restroom-boundary";
  const placing = tool === "place-facility";
  const facilities = doc.facilities?.filter(item => item.floorId === doc.meta.floor) ?? [];
  return <>
    <div className="tool-grid facility-tools">
      {types.filter(type => type !== "custom").map(type => {
        const { label, symbols } = facilityTypes[type];
        const active = placing && placement.type === type;
        const symbol = active ? placement.iconType : symbols[0];
        return <button type="button" key={type} className={`tool-tile ${active ? "active" : ""}`}
          aria-pressed={active} disabled={mode !== "2d"} onClick={() => setFacilityPlacement(type, symbol)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={facilitySymbols[symbol].path}/></svg>
          <span>{tr(label)}</span>
        </button>;
      })}
    </div>
    <div className="facility-shape-tools">
      <button type="button" className="outline-wide" disabled={mode !== "2d" || !doc.background?.dataUrl} onClick={() => { setTool("select"); setShapeMode("trace"); }}><ScanLine size={16}/>{tr("Create from plan image")}</button>
      <button type="button" className="outline-wide" disabled={mode !== "2d"} onClick={() => { setTool("select"); setShapeMode("preset"); }}><Pentagon size={16}/>{tr("Facility shape templates")}</button>
      {!doc.background?.dataUrl && <small className="help-text">{tr("Upload a background for image tracing. Templates work without an image.")}</small>}
    </div>
    {shapeMode && <FacilityShapeDialog initialMode={shapeMode} onClose={() => setShapeMode(null)}/>}
    <button type="button" className="outline-wide facility-boundary-tool"
      aria-pressed={drawingBoundary} disabled={mode !== "2d"} onClick={() => setFacilityPlacement(
        "restroom", placement.type === "restroom" ? placement.iconType : "restroom-unisex", true,
      )}>
      <Pentagon size={16}/>{tr("Draw restroom boundary")}</button>
    {(placing || drawingBoundary) && <SymbolSelect type={placement.type} value={placement.iconType}
      onChange={symbol => setFacilityPlacement(placement.type, symbol, drawingBoundary)}/>}
    {facilities.length > 0 && <label className="field-label">{tr("Find a facility")}<select aria-label={tr("Find a facility")} disabled={mode !== "2d"}
        value={facilities.find(item => item.id === selectedId)?.id ?? ""}
        onChange={e => { setTool("select"); setSelected(e.target.value); }}>
        <option value="" disabled>{tr("Choose a facility…")}</option>
        {facilities.map(item => <option key={item.id} value={item.id}>
          {(item.name || facilityTypes[item.type].label)}
        </option>)}
      </select>
    </label>}
  </>;
}

export function FacilityProperties({ facility }: { facility: Facility }) {
 const { t: tr } = useI18n();

  const [editingOutline, setEditingOutline] = useState(false);
  const { updateFacility, deleteFacility, duplicateFacility, save, historyBusy } = useEditorStore();
  const patch = (changes: Partial<Facility>) => updateFacility(facility.id, item => ({ ...item, ...changes }));
  return <aside className="right-panel" inert={historyBusy}>
    <div className="properties-header">
      <strong>{tr("Facility properties")}</strong><span className="property-id">{facility.floorId}</span>
    </div>
    <div className="properties-scroll">
      {facility.shape && <div className="property-group"><h3>{tr("Facility outline")}</h3><p className="help-text">{facility.shape.points.length}{tr(" points · ")}{(facility.shape.source === "trace" ? tr("Traced from background") : tr("Shape template"))}</p><button type="button" className="outline-wide" onClick={() => setEditingOutline(true)}><Pentagon size={16}/>{tr("Edit outline & colors")}</button></div>}
      {editingOutline && <FacilityShapeDialog facility={facility} initialMode="preset" onClose={() => setEditingOutline(false)}/>}
      <div className="property-group">
        <h3>{tr("General")}</h3>
        <label className="field-label">{tr("Facility name")}<input value={facility.name} onChange={e => patch({ name: e.target.value })}/>
        </label>
        <label className="field-label">{tr("Facility type")}<select aria-label={tr("Facility type")} value={facility.type} onChange={e => {
            const type = e.target.value as FacilityType;
            patch({ type, iconType: facilityTypes[type].symbols[0] });
          }}>
            {types.map(type => <option key={type} value={type}>{tr(facilityTypes[type].label)}</option>)}
          </select>
        </label>
        <SymbolSelect type={facility.type} value={facility.iconType} onChange={iconType => patch({ iconType })}/>
        {facility.type === "atm" && <label className="field-label">{tr("Bank")}<input value={facility.bank ?? ""} onChange={e => patch({ bank: e.target.value })}/>
        </label>}
        <label className="field-label">{tr("Details")}<textarea rows={3} value={facility.details} onChange={e => patch({ details: e.target.value })}/>
        </label>
        <label className="check-row">
          <input type="checkbox" checked={facility.labelVisible} onChange={e => patch({ labelVisible: e.target.checked })}/>{tr(" Show label")}</label>
        {facility.shape && <label className="check-row"><input type="checkbox" checked={facility.shape.showIcon} onChange={e => patch({ shape: { ...facility.shape!, showIcon: e.target.checked } })}/>{tr("Show facility icon")}</label>}
      </div>
      <ViewerElevationControls label={tr("Facility elevation")} value={facility.elevationPct ?? 100} onChange={value => patch({ elevationPct: value })} resetLabel={tr("Match shop height")}/>
      <div className="property-group">
        <h3>{tr("Position & size")}</h3>
        <div className="two-cols">
          <NumberField label={tr("X position")} value={facility.x} suffix="px" onChange={x => patch({ x })}/>
          <NumberField label={tr("Y position")} value={facility.y} suffix="px" onChange={y => patch({ y })}/>
          <NumberField label={tr("Width")} value={facility.width} min={1} suffix="px" onChange={width => patch({ width })}/>
          <NumberField label={tr("Height")} value={facility.height} min={1} suffix="px" onChange={height => patch({ height })}/>
        </div>
        <NumberField label={tr("Rotation")} value={facility.rotation} suffix="°" onChange={rotation => patch({ rotation })}/>
        <div className="button-row">
          <button type="button" className="light-button" onClick={() => patch({ rotation: (facility.rotation + 15) % 360 })}>
            <RotateCw size={15}/>{tr("Rotate 15°")}</button>
          <button type="button" className="light-button" onClick={() => patch({ width: facility.width * 1.1, height: facility.height * 1.1 })}>
            <Maximize2 size={15}/>{tr("Resize 110%")}</button>
        </div>
        {facility.boundary && <small className="help-text">{tr("Drag the symbol inside the selected area to move it. Drag the area to move both.")}</small>}
      </div>
    </div>
    <div className="properties-actions">
      <Button size="sm" className="demo-primary" onClick={save}><Save size={17}/>{tr("Save")}</Button>
      <button type="button" className="light-button" onClick={() => duplicateFacility(facility.id)}><Copy size={17}/>{tr("Duplicate")}</button>
      <button type="button" className="light-button danger-text" onClick={() => deleteFacility(facility.id)}><Trash2 size={17}/>{tr("Delete")}</button>
    </div>
  </aside>;
}
