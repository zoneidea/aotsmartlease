"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { useEffect, useRef, useState } from "react";
import { Check, Crosshair, Hand, ImagePlus, Minus, Plus, ScanLine, X } from "lucide-react";
import { useEditorStore } from "@/stores/editorStore";
import { createShapeFacility, facilityPresetPoints, facilityPresets, validFacilityOutline, type FacilityPreset, type PixelRect } from "@/lib/facilityShapes";
import { traceFacilityPixels } from "@/lib/facilityTrace";
import { facilitySchema } from "@/lib/validation";
import type { Facility, Point } from "@/types/editor";
import "./facility-trace.css";

type Candidate = { points: Point[]; preset?: FacilityPreset; box?: PixelRect; settings?: { threshold: number; gapClosing: number; simplification: number } };
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export default function FacilityShapeDialog({ facility, initialMode, onClose }: { facility?: Facility; initialMode: "trace" | "preset"; onClose: () => void }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const dialog = useRef<HTMLDialogElement>(null), source = useRef(useEditorStore.getState().doc).current;
  const originalFacility = useRef(facility).current;
  const [mode, setMode] = useState(initialMode), [image, setImage] = useState<HTMLImageElement>(), [imageError, setImageError] = useState("");
  const [camera, setCamera] = useState<PixelRect | null>(null), [region, setRegion] = useState<PixelRect>(), [panImage, setPanImage] = useState(false);
  const stage = useRef<SVGSVGElement>(null), drag = useRef<{ point: Point; camera: PixelRect; pan: boolean; client: Point; scale: number } | null>(null);
  const pointDrag = useRef<number | null>(null);
  const [preset, setPreset] = useState<FacilityPreset | null>(facility ? null : "capsule");
  const [candidate, setCandidate] = useState<Candidate | null>(facility?.shape ? { points: structuredClone(facility.shape.points) } : initialMode === "preset" ? { points: facilityPresetPoints("capsule"), preset: "capsule" } : null);
  const [name, setName] = useState(facility?.name ?? "Facility shape"), [fill, setFill] = useState(facility?.shape?.fillColor ?? "#e6eef2"), [border, setBorder] = useState(facility?.shape?.borderColor ?? "#688391");
  const [threshold, setThreshold] = useState(165), [gapClosing, setGapClosing] = useState(1), [simplification, setSimplification] = useState(2);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [editPoints, setEditPoints] = useState(false), [pointIndex, setPointIndex] = useState(0);
  const bg = source.background;
  useEffect(() => {
    const node = dialog.current!; node.showModal();
    return () => node.close();
  }, []);
  useEffect(() => {
    if (!bg?.dataUrl) return;
    let active = true;
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => { if (active) setImage(img); };
    img.onerror = () => { if (active) setImageError("The background could not be read. Use a local image or a shape template."); };
    img.src = bg.dataUrl;
    return () => { active = false; img.onload = null; img.onerror = null; };
  }, [bg?.dataUrl]);
  useEffect(() => {
    const node = stage.current;
    if (!node || !image || mode !== "trace") return;
    const width = image.naturalWidth, height = image.naturalHeight;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const matrix = node.getScreenCTM(); if (!matrix) return;
      const anchor = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      setCamera(previous => {
        const current = previous ?? { x: 0, y: 0, width, height };
        const nextWidth = clamp(current.width * Math.exp(clamp(event.deltaY, -120, 120) * .002), width / 24, width), nextHeight = nextWidth / width * height;
        return { width: nextWidth, height: nextHeight, x: clamp(anchor.x - (anchor.x - current.x) / current.width * nextWidth, 0, width - nextWidth), y: clamp(anchor.y - (anchor.y - current.y) / current.height * nextHeight, 0, height - nextHeight) };
      });
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [image, mode]);
  const natural = { width: image?.naturalWidth ?? 1, height: image?.naturalHeight ?? 1 };
  const view = camera ?? { x: 0, y: 0, ...natural };
  const imagePoint = (event: { clientX: number; clientY: number }) => {
    const matrix = stage.current?.getScreenCTM();
    const p = matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : { x: 0, y: 0 };
    return { x: clamp(p.x, 0, natural.width), y: clamp(p.y, 0, natural.height) };
  };
  const constrain = (next: PixelRect) => ({ ...next, x: clamp(next.x, 0, natural.width - next.width), y: clamp(next.y, 0, natural.height - next.height) });
  const zoomImage = (factor: number) => {
    const width = clamp(view.width / factor, natural.width / 24, natural.width), height = width / natural.width * natural.height;
    setCamera(constrain({ x: view.x + (view.width - width) / 2, y: view.y + (view.height - height) / 2, width, height }));
  };
  const applyPreset = (id: FacilityPreset) => { setMode("preset"); setPreset(id); setCandidate({ points: facilityPresetPoints(id), preset: id }); setError(""); setPointIndex(0); };
  const detect = async () => {
    if (!image || !region || region.width < 8 || region.height < 8) { setError("Drag a region around one object, leaving a small clear margin."); return; }
    setBusy(true); setError(""); setCandidate(null);
    await new Promise(resolve => requestAnimationFrame(resolve));
    try {
      const scale = Math.min(1, 384 / Math.max(region.width, region.height)), width = Math.max(8, Math.round(region.width * scale)), height = Math.max(8, Math.round(region.height * scale));
      const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true }); if (!context) throw new Error("Image tracing is unavailable in this browser.");
      context.fillStyle = "#fff"; context.fillRect(0, 0, width, height); context.drawImage(image, region.x, region.y, region.width, region.height, 0, 0, width, height);
      const settings = { threshold, gapClosing, simplification }, found = traceFacilityPixels(context.getImageData(0, 0, width, height).data, width, height, settings);
      setCandidate({ points: found.points, box: { x: region.x + found.box.x / width * region.width, y: region.y + found.box.y / height * region.height, width: found.box.width / width * region.width, height: found.box.height / height * region.height }, settings });
      setPointIndex(0); setEditPoints(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not trace this region. Try a shape template."); }
    finally { setBusy(false); }
  };
  const size = candidate?.box ?? (facility ? { width: facility.width, height: facility.height } : { width: preset === "capsule" ? 120 : 200, height: 240 });
  const pad = Math.max(size.width, size.height) * .09;
  const valid = !!candidate && validFacilityOutline(candidate.points);
  const updatePoint = (index: number, point: Point) => setCandidate(old => old && ({ ...old, points: old.points.map((p, i) => i === index ? { x: clamp(point.x, 0, 1), y: clamp(point.y, 0, 1) } : p) }));
  const commit = () => {
    if (!candidate || !valid || !name.trim()) return;
    const state = useEditorStore.getState(), current = state.doc;
    if (state.historyBusy || state.locationBusy || current.meta.building !== source.meta.building || current.meta.floor !== source.meta.floor || JSON.stringify(current.background) !== JSON.stringify(source.background) || JSON.stringify(current.canvas) !== JSON.stringify(source.canvas)) { setError("The plan/background changed. Close and reopen this tool."); return; }
    if (originalFacility && JSON.stringify(current.facilities?.find(f => f.id === originalFacility.id)) !== JSON.stringify(originalFacility)) { setError("This facility changed. Reopen the outline editor."); return; }
    try {
      const created = originalFacility ?? createShapeFacility(source, candidate.points, candidate.box, natural);
      if (!facility && mode === "preset" && preset === "capsule") created.width *= .55;
      const shape = { ...created.shape!, points: candidate.points, fillColor: fill, borderColor: border,
        source: candidate.box ? "trace" as const : candidate.preset ? "preset" as const : facility?.shape?.source ?? "preset" as const,
        trace: candidate.box && candidate.settings ? { backgroundName: bg?.name ?? "Background", rect: candidate.box, ...candidate.settings } : candidate.preset ? undefined : facility?.shape?.trace };
      const next = facilitySchema.parse({ ...created, name: name.trim(), shape });
      if (facility) state.updateFacility(facility.id, () => next); else state.addFacility(next);
      if (!useEditorStore.getState().doc.facilities?.some(f => f.id === next.id && JSON.stringify(f.shape) === JSON.stringify(next.shape))) throw new Error(useEditorStore.getState().message || "Could not add this facility.");
      state.setMessage("Facility shape saved in the draft. Publish the plan to update the Viewer."); onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Check the facility outline."); }
  };
  return <dialog ref={dialog} className="facility-shape-dialog" aria-labelledby="facility-shape-title" onKeyDownCapture={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <header><div><span className="trace-eyebrow">{tr("FACILITIES · DEMO DATA")}</span><h2 id="facility-shape-title">{(facility ? tr("Edit Facility outline") : tr("Create Facility shape"))}</h2><p>{tr("Select an object, review its outline, then add it to the plan.")}</p></div><button type="button" className="light-button" aria-label={tr("Close Facility tool")} disabled={busy} onClick={onClose}><X size={18}/></button></header>
    <div className="trace-dialog-body">
      <section className="trace-source-panel">
        {!facility && <div className="trace-tabs"><button type="button" aria-pressed={mode === "trace"} disabled={!bg || busy} onClick={() => { setMode("trace"); setCandidate(null); }}><ScanLine size={15}/>{tr("From plan image")}</button><button type="button" aria-pressed={mode === "preset"} disabled={busy} onClick={() => applyPreset(preset ?? "capsule")}><ImagePlus size={15}/>{tr("Shape templates")}</button></div>}
        {mode === "trace" && !facility ? <>
          <div className="trace-image-toolbar"><button type="button" className="light-button" aria-pressed={!panImage} onClick={() => setPanImage(false)}><Crosshair size={14}/>{tr("Select region")}</button><button type="button" className="light-button" aria-pressed={panImage} onClick={() => setPanImage(true)}><Hand size={14}/>{tr("Pan")}</button><button type="button" className="light-button" aria-label={tr("Zoom trace image out")} onClick={() => zoomImage(1 / 1.5)}><Minus size={14}/></button><button type="button" className="light-button" aria-label={tr("Zoom trace image in")} onClick={() => zoomImage(1.5)}><Plus size={14}/></button><button type="button" className="light-button" onClick={() => setCamera(null)}>{tr("Fit image")}</button></div>
          <svg ref={stage} className="trace-image-stage" aria-label={tr("Select Facility image region")} role="img" viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} style={{ cursor: panImage ? "grab" : "crosshair" }}
            onPointerDown={event => { if (!image || busy) return; event.currentTarget.setPointerCapture(event.pointerId); drag.current = { point: imagePoint(event), camera: view, pan: panImage, client: { x: event.clientX, y: event.clientY }, scale: stage.current?.getScreenCTM()?.a ?? 1 }; if (!panImage) { setRegion(undefined); setCandidate(null); setError(""); } }}
            onPointerMove={event => { const current = drag.current; if (!current) return; if (current.pan) setCamera(constrain({ ...current.camera, x: current.camera.x - (event.clientX - current.client.x) / current.scale, y: current.camera.y - (event.clientY - current.client.y) / current.scale })); else { const p = imagePoint(event); setRegion({ x: Math.min(current.point.x, p.x), y: Math.min(current.point.y, p.y), width: Math.abs(p.x - current.point.x), height: Math.abs(p.y - current.point.y) }); } }}
            onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
            {image && <image href={image.src} width={natural.width} height={natural.height}/>}
            {region && <rect {...region} fill="#03a9f422" stroke="#03a9f4" strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
            {candidate?.box && <polygon points={candidate.points.map(p => `${candidate.box!.x + p.x * candidate.box!.width},${candidate.box!.y + p.y * candidate.box!.height}`).join(" ")} fill="#03a9f422" stroke="#008cd0" strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
          </svg>
          {imageError && <p role="alert">{trFeedback(imageError)}</p>}
          {!image && !imageError && <p className="trace-note">{tr("Loading the background image…")}</p>}
          <p className="trace-note">{tr("Zoom/pan to one object, then drag a tight region with a clear margin. Image pixels are processed on this device.")}</p>
          <div className="trace-settings"><label>{tr("Line threshold ")}<output>{threshold}</output><input type="range" min="20" max="240" value={threshold} onChange={e => { setThreshold(Number(e.target.value)); setCandidate(null); }}/></label><label>{tr("Close small gaps")}<select value={gapClosing} onChange={e => { setGapClosing(Number(e.target.value)); setCandidate(null); }}><option value="0">{tr("Off")}</option><option value="1">{tr("Small")}</option><option value="2">{tr("Medium")}</option></select></label><label>{tr("Simplification ")}<output>{simplification}</output><input type="range" min=".5" max="8" step=".5" value={simplification} onChange={e => { setSimplification(Number(e.target.value)); setCandidate(null); }}/></label></div>
          <button type="button" className="demo-primary trace-detect" disabled={!image || !region || busy} onClick={() => void detect()}><ScanLine size={16}/>{(busy ? tr("Detecting outline…") : tr("Detect outline"))}</button>
        </> : <><p className="trace-note">{tr("Start with a clean silhouette. Adjust its points in the preview, then resize or rotate it on the plan.")}</p><div className="trace-preset-grid">{facilityPresets.map(item => <button type="button" key={item.id} aria-pressed={preset === item.id} onClick={() => applyPreset(item.id)}><svg viewBox="-.1 -.1 1.2 1.2" aria-hidden="true"><polygon points={facilityPresetPoints(item.id).map(p => `${p.x},${p.y}`).join(" ")} fill="#e6eef2" stroke="#688391" strokeWidth=".025"/></svg><span>{tr(item.name)}</span></button>)}</div>{!bg && <p className="trace-note">{tr("No background needed for templates. Upload a plan image to enable automatic outline detection.")}</p>}</>}
      </section>
      <section className="trace-preview-panel"><div className="trace-preview-heading"><h3>{tr("Outline preview")}</h3><span>{(candidate ? tr("{0} points", [candidate.points.length]) : tr("Awaiting selection"))}</span></div>
        <svg className="trace-preview" role="img" aria-label={tr("Facility outline preview")} viewBox={`${-pad} ${-pad} ${size.width + pad * 2} ${size.height + pad * 2}`}
          onPointerMove={event => { if (pointDrag.current === null) return; const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(event.currentTarget.getScreenCTM()!.inverse()); updatePoint(pointDrag.current, { x: p.x / size.width, y: p.y / size.height }); }}
          onPointerUp={() => { pointDrag.current = null; }} onPointerCancel={() => { pointDrag.current = null; }}>
          {candidate && <polygon points={candidate.points.map(p => `${p.x * size.width},${p.y * size.height}`).join(" ")} fill={fill} stroke={valid ? border : "#dc2837"} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>}
          {candidate && editPoints && candidate.points.map((p, i) => <circle key={i} cx={p.x * size.width} cy={p.y * size.height} r={Math.max(size.width, size.height) / 75} fill={i === pointIndex ? "#03a9f4" : "#fff"} stroke="#03a9f4" strokeWidth="1" vectorEffect="non-scaling-stroke" onPointerDown={event => { event.preventDefault(); event.currentTarget.ownerSVGElement!.setPointerCapture(event.pointerId); pointDrag.current = i; setPointIndex(i); }}/>) }
        </svg>
        <div className="trace-point-toolbar"><button type="button" className="light-button" disabled={!candidate} aria-pressed={editPoints} onClick={() => setEditPoints(!editPoints)}>{tr("Edit points")}</button><span>{(candidate ? tr("Drag points or use the fields below") : tr("Detect an outline or choose a template"))}</span></div>
        {candidate && editPoints && <div className="trace-point-fields"><label>{tr("Outline point")}<select aria-label={tr("Outline point")} value={pointIndex} onChange={e => setPointIndex(Number(e.target.value))}>{candidate.points.map((_, i) => <option key={i} value={i}>{i + 1}</option>)}</select></label><label>{tr("Point X (%)")}<input type="number" min="0" max="100" step=".1" value={Number((candidate.points[pointIndex].x * 100).toFixed(2))} onChange={e => updatePoint(pointIndex, { ...candidate.points[pointIndex], x: Number(e.target.value) / 100 })}/></label><label>{tr("Point Y (%)")}<input type="number" min="0" max="100" step=".1" value={Number((candidate.points[pointIndex].y * 100).toFixed(2))} onChange={e => updatePoint(pointIndex, { ...candidate.points[pointIndex], y: Number(e.target.value) / 100 })}/></label><button type="button" className="light-button" disabled={candidate.points.length >= 256} onClick={() => { const a = candidate.points[pointIndex], b = candidate.points[(pointIndex + 1) % candidate.points.length]; setCandidate({ ...candidate, points: [...candidate.points.slice(0, pointIndex + 1), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, ...candidate.points.slice(pointIndex + 1)] }); setPointIndex(pointIndex + 1); }}>{tr("Add point")}</button><button type="button" className="light-button danger-text" disabled={candidate.points.length <= 3} onClick={() => { setCandidate({ ...candidate, points: candidate.points.filter((_, i) => i !== pointIndex) }); setPointIndex(0); }}>{tr("Remove point")}</button></div>}
        <label className="field-label">{tr("Facility name")}<input value={name} maxLength={120} onChange={e => setName(e.target.value)}/></label>
        <div className="trace-color-fields"><label>{tr("Fill")}<input type="color" value={fill} onChange={e => setFill(e.target.value)}/></label><label>{tr("Outline")}<input type="color" value={border} onChange={e => setBorder(e.target.value)}/></label></div>
        <p className="trace-note">{tr("Facilities stay separate from rental spaces. Confirm, then Publish the plan to show this shape in the Viewer.")}</p>
        {candidate && !valid && <p className="trace-error" role="alert">{tr("Outline edges cross or duplicate. Adjust the points before saving.")}</p>}
        {error && <p className="trace-error" role="alert">{trFeedback(error)}</p>}
      </section>
    </div>
    <footer><span>{tr("Draft preview · no changes until confirmed")}</span><button type="button" className="demo-secondary" disabled={busy} onClick={onClose}>{tr("Cancel")}</button><button type="button" className="demo-primary" disabled={busy || !valid || !name.trim()} onClick={commit}><Check size={16}/>{(facility ? tr("Save outline") : tr("Create Facility"))}</button></footer>
  </dialog>;
}
