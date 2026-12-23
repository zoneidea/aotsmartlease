"use client";
import { LanguageSwitcher, useI18n } from "@/i18n/LanguageProvider";

import Link from "next/link";
import {planLocationQuery,type PlanLocation} from "@/lib/floorPlanApi";
import { useRouter } from "next/navigation";
import { BarChart3, LayoutDashboard, ChevronDown, Layers, Map, Plane, Settings2, Store, FileInput } from "lucide-react";

type Page = "dashboard" | "viewer" | "floorplan" | "tenants" | "reports" | "admin" | "imports";

const items = [
  { id: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "viewer", href: "/floor-plan", label: "Floor Plan", icon: Map },
  { id: "floorplan", href: "/", label: "Floor Plan Editor", icon: Layers },
  { id: "tenants", href: "/tenants", label: "Tenants", icon: Store },
  { id: "reports", href: "/reports", label: "Report & Analytics", icon: BarChart3 },
  { id: "imports", href: "/data-import", label: "Data Import", icon: FileInput },
  { id: "admin", href: "/admin", label: "Admin", icon: Settings2 },
] as const;

export default function AppChrome({ active, location, beforeNavigate }: { active: Page; building?: string;location?:PlanLocation; beforeNavigate?: () => Promise<boolean> }) {
 const { t: tr } = useI18n();

  const router = useRouter();
  const destination=(id:string,href:string)=>location&&id==="viewer"?"/floor-plan"+planLocationQuery(location):location&&id==="floorplan"?"/"+planLocationQuery(location):href;
  return <div className="app-chrome">
    <header className="brand-bar">
      <div className="brand"><Plane size={28} strokeWidth={3}/><strong>{tr("DMK")}</strong><span className="brand-divider"/><div><b>{tr("Airport Commercial Space Management")}</b><small>{tr("Don Mueang International Airport · Leasing & Operations")}</small></div></div>
      <div className="brand-middle"><span className="demo-badge">DEMO DATA</span><LanguageSwitcher/></div>
      <div className="user-chip"><span className="avatar">{tr("NP")}</span><span>{tr("Demo Admin")}<small>{tr("Local workspace")}</small></span><ChevronDown size={16}/></div>
    </header>
    <nav className="module-bar" aria-label={tr("Main navigation")}>
      {items.map(({ id, href, label, icon: Icon }) => <Link key={id} href={destination(id,href)} aria-current={active === id ? "page" : undefined}
        className={`module-link ${active === id ? "module-active" : ""}`}
        onNavigate={beforeNavigate ? async event => {
          event.preventDefault();
          if (await beforeNavigate()) router.push(destination(id,href));
        } : undefined}><Icon size={17}/>{tr(label)}</Link>)}
      <span className="module-status"><i/>{tr("Demo workspace")}</span>
    </nav>
  </div>;
}
