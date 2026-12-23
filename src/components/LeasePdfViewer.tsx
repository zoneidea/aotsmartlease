"use client";
import { useI18n } from "@/i18n/LanguageProvider";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Minus, Plus } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Tenant } from "@/lib/commercialDemo";
import type { LeaseDocument } from "@/lib/leaseMetadata";
import { leaseAsset } from "@/lib/leaseClient";
import { apiPath } from "@/lib/apiTransport";

function PdfCanvas({ pdf, number, scale, thumbnail = false }: { pdf: PDFDocumentProxy; number: number; scale: number; thumbnail?: boolean }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const canvas = useRef<HTMLCanvasElement>(null), [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false, task: ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]> | undefined;
    setError("");
    void pdf.getPage(number).then(async page => {
      if (cancelled || !canvas.current) return;
      const base = page.getViewport({ scale: 1 }), cssScale = thumbnail ? 120 / base.width : scale;
      const display = page.getViewport({ scale: cssScale });
      const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(16000000 / (display.width * display.height)));
      const viewport = page.getViewport({ scale: cssScale * ratio }), element = canvas.current;
      element.width = Math.ceil(viewport.width); element.height = Math.ceil(viewport.height); element.style.width = `${display.width}px`; element.style.height = `${display.height}px`;
      task = page.render({ canvas: element, canvasContext: element.getContext("2d")!, viewport });
      await task.promise;
    }).catch(e => { if (!cancelled && e?.name !== "RenderingCancelledException") setError("Could not render this page."); });
    return () => { cancelled = true; task?.cancel(); };
  }, [pdf, number, scale, thumbnail]);
  return <>{error ? <p role="alert">{trFeedback(error)}</p> : <canvas ref={canvas} aria-label={(thumbnail ? tr("Preview of page {0}", [number]) : tr("PDF page {0}", [number]))} role="img"/>}</>;
}

export default function LeasePdfViewer({ tenant, metadata, full = false }: { tenant: Tenant; metadata?: LeaseDocument; full?: boolean }) {
 const { t: tr, feedback: trFeedback } = useI18n();

  const [pdf, setPdf] = useState<PDFDocumentProxy>(), [blob, setBlob] = useState<Blob>(), [error, setError] = useState(""), [page, setPage] = useState(1), [zoom, setZoom] = useState(100), [fit, setFit] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false, task: ReturnType<typeof import("pdfjs-dist")["getDocument"]> | undefined;
    const controller = new AbortController();
    setPdf(undefined); setBlob(undefined); setError(""); setPage(1);
    void (async () => {
      let file: Blob;
      if (metadata) { const stored = await leaseAsset("get", metadata.id); if (!stored) throw new Error("The attached PDF is missing from this browser. Restore it from the original file using Edit Info. The attachment record has been retained."); file = stored; }
      else { const response = await fetch(apiPath("/api/mock/leases/demo-pdf"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tenant: { ...tenant, logoDataUrl: undefined } }), signal: controller.signal }); if (!response.ok) throw new Error("Could not load the demo PDF."); file = await response.blob(); }
      const pdfjs = await import("pdfjs-dist"); pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      if (cancelled) return;
      task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), enableXfa: false });
      const doc = await task.promise;
      if (cancelled) { await doc.destroy(); return; }
      setBlob(file); setPdf(doc);
    })().catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the PDF."); });
    return () => { cancelled = true; controller.abort(); void task?.destroy(); };
  }, [tenant, metadata]);
  useEffect(() => {
    if (!stage.current || !pdf) return;
    let cancelled = false;
    const resize = new ResizeObserver(() => { void pdf.getPage(page).then(p => { if (!cancelled && stage.current) setFit(Math.min(1.3, Math.max(0.2, (stage.current.clientWidth - 40) / p.getViewport({ scale: 1 }).width))); }).catch(() => {}); });
    resize.observe(stage.current);
    return () => { cancelled = true; resize.disconnect(); };
  }, [pdf, page]);
  const download = () => {
    if (!blob) return;
    const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = metadata?.fileName ?? `${tenant.contractNumber}-DEMO-UNSIGNED.pdf`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const windowStart = Math.floor((page - 1) / 12) * 12;
  return <div className={`lease-pdf ${full ? "lease-pdf-full" : "lease-pdf-embedded"}`}>
    <div className="lease-pdf-toolbar"><span className="lease-pdf-filename">{metadata?.fileName ?? "DEMO preview · not a signed contract"}</span><div className="lease-pdf-controls"><button className="demo-secondary" aria-label={tr("Previous PDF page")} disabled={!pdf || page <= 1} onClick={() => setPage(p => p - 1)}><ChevronLeft size={15}/></button><label className="lease-page-input">{tr("Page ")}<input type="number" aria-label={tr("PDF page number")} min={1} max={pdf?.numPages ?? 1} value={page} onChange={e => setPage(Math.min(pdf?.numPages ?? 1, Math.max(1, Number(e.target.value))))}/> / {(pdf?.numPages ?? tr("—"))}</label><button className="demo-secondary" aria-label={tr("Next PDF page")} disabled={!pdf || page >= pdf.numPages} onClick={() => setPage(p => p + 1)}><ChevronRight size={15}/></button><button className="demo-secondary" aria-label={tr("Zoom PDF out")} disabled={zoom <= 50} onClick={() => setZoom(z => z - 25)}><Minus size={14}/></button><button className="demo-secondary" onClick={() => setZoom(100)} aria-label={tr("Fit PDF width")}>{zoom}%</button><button className="demo-secondary" aria-label={tr("Zoom PDF in")} disabled={zoom >= 250} onClick={() => setZoom(z => z + 25)}><Plus size={14}/></button><button className="demo-primary" disabled={!blob} onClick={download}><Download size={14}/>{tr(" Download PDF")}</button></div></div>
    {error && <p className="demo-error lease-pdf-error" role="alert">{trFeedback(error)}</p>}
    {!pdf && !error && <p className="lease-pdf-error" role="status">{tr("Loading PDF…")}</p>}
    <div className="lease-pdf-workspace">{full && pdf && <nav className="lease-pdf-pages" aria-label={tr("Document pages")}><strong>{tr("Document pages (")}{pdf.numPages})</strong>{Array.from({ length: Math.min(12, pdf.numPages - windowStart) }, (_, i) => i + windowStart + 1).map(n => <button key={n} aria-current={page === n ? "page" : undefined} aria-label={tr("Go to PDF page {0}", [n])} onClick={() => setPage(n)}><PdfCanvas pdf={pdf} number={n} scale={1} thumbnail/><span>{n} · {(metadata ? tr("Document page") : ["Cover & Parties", "Space Schedule", "Rent & Compensation", "Signature Placeholders"][n - 1])}</span></button>)}<div className="lease-pdf-controls"><button className="demo-secondary" disabled={!windowStart} onClick={() => setPage(windowStart - 11)}>{tr("Previous 12")}</button><button className="demo-secondary" disabled={windowStart + 12 >= pdf.numPages} onClick={() => setPage(windowStart + 13)}>{tr("Next 12")}</button></div></nav>}
      <div className="lease-pdf-stage" ref={stage}>{pdf && <PdfCanvas key={`${metadata?.id ?? tenant.id}-${page}`} pdf={pdf} number={page} scale={fit * zoom / 100}/>}</div></div>
  </div>;
}
