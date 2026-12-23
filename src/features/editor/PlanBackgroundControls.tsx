"use client";
import { dataNumberFormat } from "@/i18n/format";
import { useI18n } from "@/i18n/LanguageProvider";

import { useRef, useState, type FormEvent } from "react";
import { Check, FileImage, PenLine, Upload } from "lucide-react";
import { backgroundPlacement, legacyCanvas, planFrame, planUnitsPerMetre, resolvePlanSize } from "@/lib/planView";
import { backgroundRepository } from "@/services/backgroundRepository";
import { useEditorStore } from "@/stores/editorStore";
import { frameBoundary, validatePlan } from "@/lib/planDomain";
import { importExportService } from "@/services/importExportService";
import type { Background, Size } from "@/types/editor";

const dimensionLabel = dataNumberFormat("en-US", { useGrouping: false, maximumFractionDigits: 3 });

function RealDimensions({ current, save }: { current: Size; save: (next: Size) => void }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const [error, setError] = useState("");
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const width = fields.get("width");
    const length = fields.get("length");
    const next = resolvePlanSize(current, width ? Number(width) : undefined, length ? Number(length) : undefined);
    if (!next) {
      setError(width || length ? "The resulting width and length must each be between 0.01 and 10,000 m." : "Enter a width or length to resize the background.");
      return;
    }
    setError("");
    event.currentTarget.reset();
    save(next);
  };
  const width = dimensionLabel.format(current.width);
  const length = dimensionLabel.format(current.height);
  return <form className="plan-dimensions" onSubmit={submit}>
    <small className="help-text"><strong>{tr("Current size: ")}{width} × {length}{" m"}</strong></small>
    <div className="two-cols">
      <label className="field-label">{tr("Real width (m)")}<input name="width" type="number" min="0.01" max="10000" step="any" placeholder={width}/></label>
      <label className="field-label">{tr("Real length (m)")}<input name="length" type="number" min="0.01" max="10000" step="any" placeholder={length}/></label>
    </div>
    <button className="outline-wide" type="submit">{tr("Apply actual size")}</button>
    <small className="help-text">{tr("Enter one side to keep the current proportions, or both to set the exact background size.")}</small>
    {error && <small className="help-text danger-text" role="alert">{trFeedback(error)}</small>}
  </form>;
}

export default function PlanBackgroundControls() {
 const { t: tr } = useI18n();

  const { doc, tool, setTool, updateDoc, setMessage } = useEditorStore();
  const uploadRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const { background, outline } = doc;
  const sourceSize = background ? backgroundPlacement(background, doc.canvas ?? legacyCanvas) : outline ? planFrame(doc) : null;
  const current = sourceSize && { width: sourceSize.width / planUnitsPerMetre, height: sourceSize.height / planUnitsPerMetre };
  const editImage = (patch: Partial<NonNullable<Background>>) => updateDoc(plan => ({
    ...plan, background: plan.background ? { ...plan.background, ...patch } : null,
  }));
  const upload = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const next = await backgroundRepository.fromFile(file);
      if(doc.background){if(!window.confirm(tr("Replace reference image? The business boundary and spaces stay unchanged. A backup will be downloaded.")))return;await importExportService.download(doc);}
      updateDoc(plan => ({ ...plan, background: next }));
      setTool("select");
      setMessage(`Loaded ${file.name}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load background");
    } finally {
      setBusy(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };
  const resize = (realSizeM: Size) => {
    if(!window.confirm(tr("Resize reference surface to {0} x {1} m? Space geometry and the business boundary stay unchanged.", [realSizeM.width, realSizeM.height])))return;
    updateDoc(plan => plan.background
      ? { ...plan, background: { ...plan.background, realSizeM } }
      : { ...plan, outline: plan.outline && { ...plan.outline, realSizeM } });
    setMessage("Background resized");
  };

  return <>
    <input ref={uploadRef} type="file" accept=".png,.jpg,.jpeg,.webp,.pdf" hidden onChange={event => void upload(event.target.files?.[0])}/>
    {background || outline ? <div className="file-card"><FileImage size={26}/><div>
      <strong title={background?.name}>{(background?.name ?? tr("Drawn plan outline"))}</strong>
      <small>{(background ? tr("{0} · {1} × {2} px", [background.type.toUpperCase(), background.width, background.height]) : tr("{0} corners", [outline?.points.length]))}</small>
    </div><Check size={17} color="#2bbf75"/></div> : <div className="upload-empty"><FileImage size={26}/><span>{tr("Upload a reference or draw the floor boundary.")}</span></div>}
    <div className="plan-background-actions">
      <button className="outline-wide" type="button" onClick={() => uploadRef.current?.click()} disabled={busy}>
        <Upload size={16}/>{(busy ? tr("Processing…") : (background ? tr("Replace background") : tr("Upload floor plan")))}
      </button>
      <button className="outline-wide" type="button" aria-pressed={tool === "plan-outline"} disabled={busy}
        onClick={() => setTool(tool === "plan-outline" ? "select" : "plan-outline")}><PenLine size={16}/>{(outline ? tr("Redraw plan outline") : tr("Draw plan outline"))}</button>
    </div>
    <small className="help-text">{tr("PNG, JPG, WEBP, PDF · up to 20 MB · PDF page 1")}</small>
    <button className="light-button" onClick={()=>{const next={...doc,boundary:{points:frameBoundary(doc)}};const issues=validatePlan(next);if(issues.length){setMessage(issues[0].message);return;}if(window.confirm(tr("Use the current reference bounds as the business boundary?")))updateDoc(()=>next);}}>{tr("Set boundary from reference")}</button>
    {doc.boundary&&<button className="light-button" onClick={()=>{if(window.confirm(tr("Remove containment boundary? Existing space geometry stays unchanged.")))updateDoc(p=>({...p,boundary:undefined}));}}>{tr("Remove business boundary")}</button>}
    {current && <RealDimensions key={JSON.stringify([background?.name, current.width, current.height])} current={current} save={resize}/>}
    {background && <details className="background-details"><summary>{tr("Background settings")}</summary><div className="control-stack">
      <label>{tr("Opacity ")}<span>{Math.round(background.opacity * 100)}%</span><input type="range" min="0" max="1" step="0.05" value={background.opacity} onChange={event => editImage({ opacity: Number(event.target.value) })}/></label>
      <div className="button-row"><button type="button" className="light-button" onClick={() => editImage({ visible: !background.visible })}>{(background.visible ? tr("Visible") : tr("Hidden"))}</button>
        <button type="button" className="light-button" onClick={() => editImage({ locked: !background.locked })}>{(background.locked ? tr("Locked") : tr("Unlocked"))}</button></div>
      <div className="button-row"><button type="button" className="light-button" onClick={() => editImage({ x: 0, y: 0 })}>{tr("Center image")}</button>
        <button type="button" className="light-button" onClick={() => editImage({ rotation: (background.rotation + 90) % 360 })}>{tr("Rotate 90°")}</button></div>
      <button type="button" className="light-button danger-text" onClick={() => updateDoc(plan => ({ ...plan, background: null }))}>{tr("Remove")}</button>
      <small className="help-text">{tr("Unlock to drag the background on the canvas.")}</small>
    </div></details>}
    {!background && outline && <button type="button" className="light-button danger-text" onClick={() => updateDoc(plan => ({ ...plan, outline: undefined }))}>{tr("Remove outline")}</button>}
  </>;
}
