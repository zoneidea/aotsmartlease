"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Combine, SplitSquareHorizontal, X } from "lucide-react";
import { mergeSpaces, originalMerge, splitSpaceGeometry } from "@/lib/spaceLineage";
import { geometryAreaSqm } from "@/lib/planDomain";
import { worldSpaceBoundary } from "@/lib/spaceCollision";
import { commercialDemo } from "@/lib/commercialDemo";
import type { Block } from "@/types/editor";
import { clipLayout, mergeGeometry, sameFootprint } from "@/lib/spaceTopology";
import { splitLayouts, type SplitLayout } from "@/lib/spacePartition";
import { usedSpaceCodes, useEditorStore } from "@/stores/editorStore";

export default function SpacePartitionControls() {
 const { t: tr, feedback: trFeedback } = useI18n();

  const { doc, selectedId, mode, updateDoc, setSelected, setTool, setMessage } = useEditorStore();
  const [operation, setOperation] = useState<"split" | "merge" | null>(null);
  const [layout, setLayout] = useState<SplitLayout | "restore">("columns");
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [resultZone,setResultZone]=useState("");const [resultUsage,setResultUsage]=useState<NonNullable<Block["usage"]>>("rentable");const [resultStatus,setResultStatus]=useState<Block["status"]>("Vacant");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const eligible = doc.blocks.filter(block => block.visible && !block.locked);
  const selected = eligible.find(block => block.id === selectedId);
  const candidates = eligible.filter(block => block.id !== selectedId);
  const mergeSelection = selected ? [selected, ...candidates.filter(block => extraIds.includes(block.id))] : [];
  const previousMerge = selected && originalMerge(doc, selected);
  let canRestore = false;
  let mergeError = "";
  try {
    if (selected && previousMerge) canRestore = sameFootprint(selected.geometry, previousMerge.after[0].geometry);
    if (operation === "merge" && extraIds.length) mergeGeometry(mergeSelection);
  } catch (cause) {
    mergeError = cause instanceof Error ? cause.message : "Could not validate the boundary.";
  }

  useEffect(() => {
    if (operation && !dialog.current?.open) dialog.current?.showModal();
  }, [operation]);

  let preview:Block["geometry"][]=[];
  try{if(selected&&operation==="merge"&&extraIds.length&&!mergeError)preview=[mergeGeometry(mergeSelection)];if(selected&&operation==="split")preview=layout==="restore"?previousMerge?.before.map(b=>b.geometry)??[]:clipLayout(selected.geometry,splitLayouts[layout].cells);}catch{/* Invalid geometry is reported on apply. */}
  const previewPoints=preview.map(worldSpaceBoundary),all=previewPoints.flat();const minX=Math.min(...all.map(p=>p.x)),minY=Math.min(...all.map(p=>p.y));const width=Math.max(1,Math.max(...all.map(p=>p.x))-minX),height=Math.max(1,Math.max(...all.map(p=>p.y))-minY);
  const masters=commercialDemo.loadAdmin();const affected=selected?commercialDemo.loadTenants().filter(t=>[selected,...mergeSelection].some(b=>[t.spaceCode,...(t.spaceCodes??[])].includes(b.spaceCode))):[];
  const close = () => { dialog.current?.close(); setOperation(null); };
  const open = (next: "split" | "merge") => {
    setLayout(canRestore ? "restore" : "columns");
    setExtraIds([]);
    setReason("");setResultUsage(selected?.usage??"rentable");setResultZone(selected?.zoning??masters.zones[0].name);setResultStatus(selected?.status??"Vacant");
    setError("");
    setOperation(next);
  };

  const apply = (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !operation) return;
    try {
      const current = useEditorStore.getState().doc;
      const anchor = current.blocks.find(space => space.id === selected.id);
      if (!anchor) throw new Error("This space is no longer available.");
      const reserved = usedSpaceCodes(current);
      const details = { actor: "Demo Admin", reason,resultUsage };
      const others = extraIds.map(id => current.blocks.find(space => space.id === id));
      if (others.some(space => !space)) throw new Error("A selected space is no longer available.");
      const result = operation === "merge" ?
        mergeSpaces(current, [anchor.spaceCode, ...others.map(space => space!.spaceCode)], details, reserved) :
        splitSpaceGeometry(current, anchor.spaceCode, layout === "restore" ? { restore: true } :
          { geometries: clipLayout(anchor.geometry, splitLayouts[layout].cells) }, details, reserved);
      if(operation==="merge"){const zone=masters.zones.find(z=>z.name===resultZone);if(!zone)throw new Error("Select a valid zone.");for(const b of result.change.after)Object.assign(b,{zoning:zone.name,fillColor:zone.fill,borderColor:zone.edge,status:resultStatus});result.plan.blocks=result.plan.blocks.map(b=>result.change.after.find(a=>a.id===b.id)??b);}
      if (!updateDoc(() => result.plan)) return;
      setSelected(result.change.after[0].id);
      setTool("select");
      setMessage(`${operation === "merge" ? "Merged" : "Split"} spaces: ${result.change.after.map(space => space.spaceCode).join(", ")}`);
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change these spaces.");
    }
  };

  return <>
    <div className="partition-buttons">
      <button className="light-button" type="button" disabled={!selected || mode !== "2d"} onClick={() => open("split")}><SplitSquareHorizontal size={16}/>{tr("Split space")}</button>
      <button className="light-button" type="button" disabled={!selected || mode !== "2d" || !candidates.length} onClick={() => open("merge")}><Combine size={16}/>{tr("Merge spaces")}</button>
    </div>
    {!selected && <small className="help-text">{tr("Select a visible, unlocked space.")}</small>}
    {operation && selected && <dialog ref={dialog} className="floor-dialog partition-dialog" aria-labelledby="partition-title" onClose={() => setOperation(null)}>
      <div className="floor-dialog-heading"><div><h2 id="partition-title">{(operation === "split" ? tr("Split space") : tr("Merge spaces"))}</h2><p>{selected.spaceCode} · {selected.name}</p></div><button type="button" className="floor-close" aria-label={tr("Close")} onClick={close}><X size={19}/></button></div>
      <form onSubmit={apply}>
        <div className="floor-dialog-body">
          {operation === "split" ? <fieldset className="partition-options">
            <legend>{tr("Choose a split layout")}</legend>
            {canRestore && previousMerge && <label className="partition-option">
              <input type="radio" name="split-layout" value="restore" checked={layout === "restore"} onChange={() => setLayout("restore")}/>
              <strong>{tr("Restore original spaces")}</strong><small>{previousMerge.before.map(space => space.spaceCode).join(", ")}</small>
            </label>}
            {(Object.keys(splitLayouts) as SplitLayout[]).map(key => <label className="partition-option" key={key}>
              <input type="radio" name="split-layout" value={key} checked={layout === key} onChange={() => setLayout(key)}/>
              <span className="partition-picture" aria-hidden="true">
                {splitLayouts[key].cells.map(([left, top, right, bottom], index) =>
                  <span key={index} style={{ gridColumn: `${Math.round(left * 6) + 1} / ${Math.round(right * 6) + 1}`, gridRow: `${top * 2 + 1} / ${bottom * 2 + 1}` }}>{index + 1}</span>)}
              </span>
              <strong>{tr(splitLayouts[key].label)}</strong>
            </label>)}
          </fieldset> : <fieldset className="merge-options">
            <legend>{tr("Select other spaces to combine")}</legend>
            <p>{tr("Spaces must share edges and form one footprint without gaps or overlaps. The combined space receives a new Space ID.")}</p>
            <div className="merge-list">{candidates.map(block => <label key={block.id}>
              <input type="checkbox" checked={extraIds.includes(block.id)} onChange={event => setExtraIds(event.target.checked ? [...extraIds, block.id] : extraIds.filter(id => id !== block.id))}/>
              <strong>{block.spaceCode}</strong><span>{block.name}</span>
            </label>)}</div>
            <p role="status">{(mergeError || ((extraIds.length ? tr("{0} spaces ready to merge.", [mergeSelection.length]) : tr("Select at least one adjoining space."))))}</p>
          </fieldset>}
          {preview.length>0&&<div className="partition-preview"><strong>{tr("Result preview ? ")}{preview.length}{tr(" pieces")}</strong><svg viewBox={`${minX-5} ${minY-5} ${width+10} ${height+10}`} width="100%" height="140" aria-label={tr("Merge split result preview")}>{previewPoints.map((points,i)=><polygon key={i} points={points.map(p=>`${p.x},${p.y}`).join(" ")} fill={["#d6e2bc","#ffffcb","#c4d8ef","#fbcced"][i%4]} stroke="#166189" strokeWidth={1}/>)}</svg><p>{tr("Before: ")}{(operation==="merge"?mergeSelection:[selected]).reduce((n,b)=>n+geometryAreaSqm(b),0).toFixed(3)}{tr(" m? ? After: ")}{preview.reduce((n,g)=>n+geometryAreaSqm({...selected,geometry:g}),0).toFixed(3)}{tr(" m?")}</p><p>{tr("Signing references retained: ")}{affected.map(t=>`${t.contractNumber} (${t.spaceCode})`).join(", ")||"No saved contracts"}</p></div>}
          {operation==="merge"&&<div className="two-cols"><label className="field-label">{tr("Result zone")}<select value={resultZone} onChange={e=>setResultZone(e.target.value)}>{masters.zones.map(z=><option value={z.name} key={z.name}>{z.name}</option>)}</select></label><label className="field-label">{tr("Result use")}<select value={resultUsage} onChange={e=>setResultUsage(e.target.value as NonNullable<Block["usage"]>)}>{["rentable","common","closed"].map(v=><option value={v} key={v}>{v}</option>)}</select></label><label className="field-label">{tr("Result status")}<select value={resultStatus} onChange={e=>setResultStatus(e.target.value as Block["status"])}>{["Vacant","Occupied","On Process"].map(v=><option value={v} key={v}>{v}</option>)}</select></label></div>}
          <label className="field-label">{tr("Reason")}<textarea required maxLength={500} rows={2} value={reason} onChange={event => setReason(event.target.value)}/></label>
          {error && <p className="demo-error" role="alert">{trFeedback(error)}</p>}
        </div>
        <div className="floor-dialog-actions"><button type="button" className="demo-secondary" onClick={close}>{tr("Cancel")}</button><button type="submit" className="demo-primary" disabled={!reason.trim() || (operation === "merge" && (!extraIds.length || Boolean(mergeError)))}>{(operation === "split" ? tr("Apply split") : tr("Apply merge"))}</button></div>
      </form>
    </dialog>}
  </>;
}
