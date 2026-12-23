"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import { languageStorageKey } from "@/i18n/preference";

import { useEffect, useMemo, useRef, useState } from "react";
import { useEditorStore } from "@/stores/editorStore";
import { assertUniqueSpaceCodes, editorRepository, readVersions, versionKey } from "@/repositories/editorRepository";
import { comparePlans, emptyVersions, restoreVersion, type PlanVersion } from "@/lib/planVersions";
import { businessDate, type PlanIssue } from "@/lib/planDomain";
import { requestPlanCommand } from "@/lib/planGateway";
import { createBlockId } from "@/lib/seed";
import { demoPlan, sampleLocation, sampleTenants } from "@/lib/demoDataset";
import { commercialDemo } from "@/lib/commercialDemo";
import { importExportService } from "@/services/importExportService";
import type { DocumentData } from "@/types/editor";

type Preview = { kind: "sample" | "restore"; plan: DocumentData; versionId?: string };
const messageOf = (error: unknown) => error instanceof Error ? error.message : "Plan operation failed. Please try again.";
const formatTime = (date: string) => new Date(date).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" });

function Changes({ before, after }: { before: DocumentData; after: DocumentData }) {
 const { t: tr } = useI18n();


  const diff = comparePlans(before, after);
  return <div className="plan-change-summary">
    {(["added", "removed", "changed"] as const).map(key => <p key={key}><strong>{tr(key)}: {diff[key].length}</strong>{diff[key].length > 0 && <small>{diff[key].join(", ")}</small>}</p>)}
  </div>;
}

export default function PlanGovernance() {
 const { t: tr, feedback: trFeedback } = useI18n();

  const { doc, setMessage, setSelected, locationBusy } = useEditorStore();
  const [reason, setReason] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(businessDate());
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [error, setError] = useState("");
  const [, setRefresh] = useState(0);
  const [pending, setPending] = useState<Preview>();
  const [validation, setValidation] = useState<{ document: DocumentData; issues: PlanIssue[]; at: string }>();
  let rawHistory: string | null | undefined;
  try { rawHistory = localStorage.getItem(versionKey(doc.meta)); } catch { rawHistory = undefined; }
  const loaded = useMemo(() => {
    if (rawHistory === undefined) return { state: emptyVersions(), error: "Browser history storage is unavailable." };
    try { return { state: readVersions({ building: doc.meta.building, floor: doc.meta.floor }), error: "" }; }
    catch (error) { return { state: emptyVersions(), error: messageOf(error) }; }
  }, [rawHistory, doc.meta.building, doc.meta.floor]);
  useEffect(() => {
    const update = () => setRefresh(value => value + 1);
    const onStorage = (event: StorageEvent) => { if (event.key !== languageStorageKey) update(); };
    window.addEventListener("dmk-workspace-change", update);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("dmk-workspace-change", update); window.removeEventListener("storage", onStorage); };
  }, []);
  const history = loaded.state.versions;
  const location = sampleLocation(doc.meta.building, doc.meta.floor);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(effectiveDate) && !Number.isNaN(Date.parse(effectiveDate));
  const canCommit = !busy && !locationBusy && !loaded.error && Boolean(reason.trim()) && dateValid;

  const run = async (saveFirst: boolean, task: (source: DocumentData) => Promise<void>) => {
    if (running.current || useEditorStore.getState().locationBusy) return;
    running.current = true; setBusy(true); setError("");
    try {
      if (saveFirst && !await useEditorStore.getState().savePendingEdits()) throw new Error("The draft could not be saved. Resolve the Save error before continuing.");
      useEditorStore.setState({ historyBusy: true });
      await task(useEditorStore.getState().doc);
    } catch (error) {
      setError(messageOf(error)); setMessage(messageOf(error));
    } finally {
      useEditorStore.setState({ historyBusy: false });
      running.current = false; setBusy(false); setRefresh(value => value + 1);
    }
  };
  const validate = async (source: DocumentData) => {
    setValidation(undefined);
    assertUniqueSpaceCodes(source);
    const response = await requestPlanCommand({ command: "validate", plan: source, previous: null,
      expectedRevision: 0, versions: emptyVersions(), effectiveDate: businessDate() });
    setValidation({ document: source, issues: response.issues, at: new Date().toISOString() });
    return response.issues;
  };
  const accept = (committed: DocumentData, replacement = false) => {
    useEditorStore.setState({ doc: committed, dirty: false, saveStatus: "saved", savedAt: committed.meta.updatedAt,
      ...(replacement ? { past: [], future: [], selectedId: null, mode: "2d", tool: "select" } : {}) });
  };
  const act = (kind: PlanVersion["kind"]) => run(true, async source => {
    if (kind === "published" && (await validate(source)).length) throw new Error("Resolve the validation issues below before publishing.");
    const committed = await editorRepository.save({ ...source, meta: { ...source.meta, updatedAt: new Date().toISOString() } }, true,
      { kind, reason, operationId: createBlockId(), effectiveDate });
    accept(committed); setReason("");
    setMessage(kind === "published" ? "Published revision saved locally" : "Version snapshot created");
  });
  const previewRestore = (version: PlanVersion) => {
    try {
      setError(""); setPending({ kind: "restore", versionId: version.id, plan: restoreVersion(doc, version) });
      setReason(`Restore: ${version.reason}`.slice(0, 500));
    } catch (error) { setError(messageOf(error)); }
  };
  const apply = () => run(true, async source => {
    if (!pending) return;
    if (pending.plan.meta.building !== source.meta.building || pending.plan.meta.floor !== source.meta.floor) throw new Error("The selected location changed. Preview this plan again.");
    const version = pending.kind === "restore" ? readVersions(source.meta).versions.find(v => v.id === pending.versionId) : undefined;
    if (pending.kind === "restore" && !version) throw new Error("This version is no longer available. Refresh the history.");
    const candidate = version ? restoreVersion(source, version) : structuredClone(pending.plan);
    candidate.meta = { ...candidate.meta, revision: source.meta.revision, published: false, updatedAt: new Date().toISOString() };
    assertUniqueSpaceCodes(candidate);
    await importExportService.download(source);
    // Freeze lazily supplied old fixture contracts before switching dataset provenance.
    const preserved = pending.kind === "sample" ? commercialDemo.loadTenants() : undefined;
    if (preserved) commercialDemo.saveTenants(preserved);
    // Commit restored draft + new immutable version together; keep the visible draft on failure.
    const committed = await editorRepository.save(candidate, true, version ?
      { kind: "version", reason, operationId: createBlockId(), effectiveDate } : undefined);
    accept(committed, true); setPending(undefined);
    if (preserved && location) {
      const samples = sampleTenants(true).filter(t => t.location?.building === source.meta.building && t.location.floor === source.meta.floor && !preserved.some(old => old.id === t.id));
      try { commercialDemo.saveTenants([...preserved, ...samples]); }
      catch (error) { throw new Error(`Plan saved, but sample contracts could not be added: ${messageOf(error)}`); }
    }
    setMessage("Replacement loaded as a draft; backup JSON downloaded. Create a version or Publish when ready.");
  });
  const exportHistory = () => {
    try {
      const raw = localStorage.getItem(versionKey(doc.meta)) ?? JSON.stringify(emptyVersions(), null, 2);
      const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
      const link = document.createElement("a"); link.href = url; link.download = `plan-history-${doc.meta.building}-${doc.meta.floor}.json`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { setError(messageOf(error)); }
  };

  return <section className="plan-governance" aria-busy={busy}>
    <p className="help-text">{tr("Save keeps your latest draft. Create version keeps a snapshot. Publish updates the Viewer from its effective date. All records are stored in this browser.")}</p>
    {loaded.error && <p role="alert" className="governance-error">{tr("History unavailable: ")}{trFeedback(loaded.error)}{tr(" Export history JSON before recovering browser data. Existing history has not been cleared.")}</p>}
    {error && <p role="alert" className="governance-error">{trFeedback(error)}</p>}
    {busy && <p className="help-text">{tr("Working on this plan. Please wait...")}</p>}
    <details className="plan-history-details">
      <summary>{tr("Versions & publish · ")}{history.length}{tr(" snapshots")}</summary>
      <label className="field-label">{tr("Change reason")}<input maxLength={500} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} placeholder={tr("Describe this revision")}/></label>
      <label className="field-label">{tr("Effective date")}<input type="date" value={effectiveDate} disabled={busy} onChange={e => setEffectiveDate(e.target.value)}/></label>
      {!reason.trim() && <small className="help-text">{tr("Enter a change reason to enable Create version and Publish revision.")}</small>}
      {!dateValid && <small className="error">{tr("Choose a valid effective date.")}</small>}
      <div className="button-row"><button type="button" className="light-button" disabled={!canCommit} onClick={() => void act("version")}>{tr("Create version")}</button>
        <button type="button" className="light-button" disabled={!canCommit} onClick={() => {
          if (window.confirm(tr("Publish this immutable revision? Viewer and current reports will use it from the effective date."))) void act("published");
        }}>{tr("Publish revision")}</button></div>
      {!loaded.error && !history.length && <p className="help-text">{tr("No saved versions yet. Save and Autosave do not create history snapshots.")}</p>}
      <ol className="plan-version-list">{history.map((version, index) => ({ version, number: index + 1 })).reverse().map(({ version, number }) => <li key={version.id} className="version-row">
        <strong>{tr("Version ")}{number} · {(version.kind === "published" ? "Published" : tr("Snapshot"))}</strong>
        <small>{version.actor} · {version.reason}</small><small>{tr("Saved ")}{formatTime(version.at)}{tr(" · Effective ")}{version.effectiveDate}</small>
        <details><summary>{tr("Compare with draft")}</summary><Changes before={version.plan} after={doc}/></details>
        <button type="button" className="light-button" disabled={busy || locationBusy} aria-label={tr("Preview restore version {0}", [number])} onClick={() => previewRestore(version)}>{tr("Preview restore")}</button>
      </li>)}</ol>
    </details>
    <button type="button" className="outline-wide" disabled={busy || locationBusy} onClick={() => void run(false, async source => { await validate(source); })}>{tr("Validate plan")}</button>
    {validation && <div className="plan-validation-results" role="region" aria-label={tr("Plan validation results")}>
      <small>{tr("Checked ")}{formatTime(validation.at)}</small>
      {validation.document !== doc ? <p>{tr("Plan changed. Run Validate plan again.")}</p> : validation.issues.length ? <><p>{validation.issues.length}{tr(" issue(s) found. Select an issue to inspect its space.")}</p>{validation.issues.map((issue, index) => <button type="button" key={index} className="validation-issue" disabled={!issue.spaceId} onClick={() => issue.spaceId && setSelected(issue.spaceId)}>{trFeedback(issue.message)}</button>)}</> : <p>{tr("Plan geometry is valid.")}</p>}
    </div>}
    {!doc.boundary && <small className="help-text">{tr("No business boundary. Drawing remains available; containment is not checked.")}</small>}
    <button type="button" className="light-button" onClick={exportHistory}>{tr("Export history JSON")}</button>
    {location && <details><summary>{tr("DEMO sample · ")}{location.label}</summary><p className="help-text">{tr("DEMO LAYOUT — not a surveyed floor plan. Loading a sample replaces only this draft after a backup.")}</p><button type="button" className="light-button" disabled={busy || locationBusy || Boolean(loaded.error)} onClick={() => {
      const plan = demoPlan(doc.meta.building, doc.meta.floor, true); if (plan) { setError(""); setPending({ kind: "sample", plan }); }
    }}>{tr("Preview sample plan")}</button></details>}
    {pending && <div role="dialog" aria-label={tr("Preview plan replacement")} className="replacement-preview">
      <strong>{tr("Replacement preview")}</strong><p>{pending.plan.meta.building} / {pending.plan.meta.floor} · {pending.plan.blocks.length}{tr(" spaces")}</p>
      <Changes before={doc} after={pending.plan}/><p>{tr("Contract records remain unchanged. History, identity and Lock checks still apply.")}</p>
      {pending.kind === "restore" && <p>{tr("Restore reason: ")}{reason}{tr(". A new snapshot will be created; publication remains unchanged.")}</p>}
      <div className="button-row"><button type="button" className="light-button" disabled={busy || Boolean(loaded.error) || (pending.kind === "restore" && (!reason.trim() || !dateValid))} onClick={() => void apply()}>{tr("Back up & apply")}</button><button type="button" className="light-button" disabled={busy} onClick={() => setPending(undefined)}>{tr("Cancel")}</button></div>
    </div>}
  </section>;
}
