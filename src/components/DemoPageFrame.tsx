"use client";
import { useI18n } from "@/i18n/LanguageProvider";
import { useEffect, useRef, type ReactNode } from "react";
import AppChrome from "@/components/AppChrome";

export default function DemoPageFrame({ page, title, subtitle, icon, filters, action, children, building = "Terminal 2" }: {
  page: "dashboard" | "tenants" | "reports" | "admin" | "imports"; title: string; subtitle: string; icon: ReactNode;
  filters?: ReactNode; action?: ReactNode; children: ReactNode; building?: string;
}) {
 const { t: tr } = useI18n();
  const frame = useRef<HTMLElement>(null);
  const reportHeader = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parent = frame.current, header = reportHeader.current;
    if (page !== "reports" || !parent || !header) return;
    const measure = () => parent.style.setProperty("--report-header-height", `${Math.ceil(header.getBoundingClientRect().height)}px`);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(header);
    window.addEventListener("resize", measure);
    return () => { observer?.disconnect(); window.removeEventListener("resize", measure); parent.style.removeProperty("--report-header-height"); };
  }, [page]);

  const heading = <>
    <AppChrome active={page} building={building}/>
    <div className="page-bar demo-page-bar">
      <div className="page-title"><span className="workspace-toolbar-icon">{icon}</span><strong>{title}</strong>
        <span className="breadcrumb">›</span>{filters ?? <span className="muted">{subtitle}</span>}
      </div>{action}
    </div>
  </>;

  return <main ref={frame} className={`app demo-page ${page}-page`}>
    {page === "reports" ? <div ref={reportHeader} className="report-sticky-header">{heading}</div> : heading}
    <div className="demo-content">{children}</div>
    <footer className="status-bar demo-footer"><span>{tr("DEMO DATA · Browser local workspace")}</span><span>{tr("Changes stay on this device")}</span></footer>
  </main>;
}
