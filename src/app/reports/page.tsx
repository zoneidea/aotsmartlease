"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BarChart3, FileSpreadsheet, FileText, Search, PanelLeftClose, PanelLeftOpen, LayoutDashboard, TrendingUp, PieChart, Calculator, Building2, CalendarClock, History, ShieldCheck, Zap, ListChecks, Download } from "lucide-react";
import DemoPageFrame from "@/components/DemoPageFrame";
import ReportViews from "@/features/reports/ReportViews";
import { useCommercialResource } from "@/lib/commercialClient";
import { analyticsFiltersSchema, reportCatalog, reportIdSchema, type AnalyticsFilters, type ReportId } from "@/lib/reportCatalog";
import { reportTable } from "@/lib/reportExport";
import { downloadWorkspaceCsv } from "@/lib/workspaceCsv";
import { recordAudit } from "@/lib/demoAudit";
import { workspaceChanged } from "@/repositories/editorRepository";
import { apiPath } from "@/lib/apiTransport";
import { businessDate } from "@/lib/planDomain";
const icons = [LayoutDashboard,TrendingUp,PieChart,Calculator,Building2,Building2,CalendarClock,History,ShieldCheck,Zap,ListChecks];
const defaults = (): AnalyticsFilters => ({building:"Terminal 2",floor:"all",year:Number(businessDate().slice(0,4)),period:"ytd"});
const hashes: Record<string, ReportId> = {"#monthly-revenue":"revenue","#revenue-detail":"zoning","#occupancy":"occupancy","#expiry-exposure":"expiry","#contract-history":"history","#historical-snapshots":"vacancy"};
function queryFor(filters:AnalyticsFilters,view:ReportId) {const params=new URLSearchParams({report:view});for(const [k,v]of Object.entries(filters))if(v!==undefined&&v!=="")params.set(k,String(v));return "/reports?"+params;}
export default function ReportsPage(){
  const [view,setView]=useState<ReportId>("overview"),[filters,setFilters]=useState<AnalyticsFilters>(defaults),[hydrated,setHydrated]=useState(false),[menuQuery,setMenuQuery]=useState(""),[collapsed,setCollapsed]=useState(false),[exporting,setExporting]=useState(false),[notice,setNotice]=useState("");
  const lastLogged=useRef("");
  useEffect(()=>{const read=()=>{const q=Object.fromEntries(new URLSearchParams(window.location.search));const selected=reportIdSchema.safeParse(q.report??hashes[window.location.hash]??"overview");const raw={...q,...(q.year?{year:Number(q.year)}:{})};const parsed=analyticsFiltersSchema.safeParse(raw);setView(selected.success?selected.data:"overview");setFilters(parsed.success?{...parsed.data,year:parsed.data.year??Number(businessDate().slice(0,4))}:defaults());setHydrated(true);};read();window.addEventListener("popstate",read);window.addEventListener("hashchange",read);return()=>{window.removeEventListener("popstate",read);window.removeEventListener("hashchange",read);};},[]);
  useEffect(()=>{if(hydrated)window.history.replaceState(null,"",queryFor(filters,view));},[filters,view,hydrated]);
  useEffect(()=>{if(!hydrated||lastLogged.current===view)return;lastLogged.current=view;try{recordAudit({area:"Reports",action:"Viewed report",target:view,detail:"DEMO report navigation"});workspaceChanged();}catch{setNotice("Could not record report access in browser storage.");}},[view,hydrated]);
  const {result:data,snapshot,admin,loading,error,retry}=useCommercialResource("analytics",filters);
  const logos=useMemo(()=>new Map(snapshot?.tenants.map(t=>[t.id,t.logoDataUrl])),[snapshot]);
  const colors=useMemo(()=>new Map(admin.zones.map(z=>[z.name,{fill:z.fill,edge:z.edge}])),[admin.zones]);
  const selected=reportCatalog.find(r=>r.id===view)!;
  const update=<K extends keyof AnalyticsFilters>(key:K,next:AnalyticsFilters[K])=>setFilters(f=>({...f,[key]:next,...(key==="building"?{floor:"all"}:{}),...(key==="year"?{month:undefined}:{})}));
  const navigate=(next:ReportId)=>{const clean={building:filters.building,floor:filters.floor,year:filters.year,period:filters.period,month:filters.month};window.history.pushState(null,"",queryFor(clean,next));setView(next);setFilters(clean);setNotice("");window.scrollTo(0,0);};
  const logExport=(format:string)=>{recordAudit({area:"Reports",action:"Exported report",target:view,detail:`${format}; ${JSON.stringify(filters)}`});workspaceChanged();};
  const exportCsv=()=>{if(!data)return;try{const table=reportTable(data,view==="overview"?"zoning":view);downloadWorkspaceCsv([table.headers,...table.rows.map(row=>row.map(v=>v??""))],`dmk-${view}.csv`);logExport("CSV");}catch(e){setNotice((e as Error).message);}};
  const exportExcel=async()=>{if(!snapshot||!data)return;setExporting(true);setNotice("");try{const response=await fetch(apiPath("/api/mock/reports/export"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({workspace:snapshot.workspace,filters,reportId:view})});if(!response.ok){const body=await response.json();throw new Error(body.error?.message??"Could not export Excel.");}const url=URL.createObjectURL(await response.blob()),a=document.createElement("a");a.href=url;a.download=`dmk-${view}-${data.asOf}.xlsx`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);logExport("XLSX");setNotice("Excel report downloaded with the active filters.");}catch(e){setNotice((e as Error).message);}finally{setExporting(false);}};
  const exportPdf=()=>{try{logExport("Print / PDF requested");window.print();}catch(e){setNotice((e as Error).message);}};
  const select=(key:keyof AnalyticsFilters,label:string,options:{value:string;label:string}[])=> <label key={key}>{label}<select aria-label={label} value={String(filters[key]??"")} onChange={e=>update(key,e.target.value as never)}>{options.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select></label>;
  const locations=data?.options.locations??snapshot?.plans.map(p=>p.meta)??[],buildings=[...new Set(locations.map(l=>l.building))],floors=[...new Set(locations.filter(l=>!filters.building||l.building===filters.building).map(l=>l.floor))];
  const visible=reportCatalog.filter(r=>(r.id+" "+r.label+" "+r.group).toLowerCase().includes(menuQuery.toLowerCase()));
  const disabled=loading||!!error||!data||exporting;
  return <DemoPageFrame page="reports" title="Commercial Revenue & Occupancy Analytics" subtitle={selected.label} icon={<BarChart3 size={17}/>} filters={<><span className="report-current-title">{selected.label}</span>{["overview","revenue","vacancy"].includes(view)&&<select className="workspace-toolbar-filter" aria-label="Select reporting period" value={filters.period??"ytd"} onChange={e=>update("period",e.target.value as AnalyticsFilters["period"])}><option value="ytd">{filters.year} · Calendar YTD</option><option value="year">{filters.year} · All quarters</option><option value="q1">Jan – Mar</option><option value="q2">Apr – Jun</option><option value="q3">Jul – Sep</option><option value="q4">Oct – Dec</option><option value="12m">Last 12 months</option></select>}</>} action={<div className="workspace-toolbar-actions"><button className="demo-secondary report-excel" disabled={disabled} onClick={()=>void exportExcel()}><FileSpreadsheet size={14}/>{exporting?"Exporting…":"Export Excel"}</button><button className="demo-primary" disabled={disabled} onClick={exportPdf}><FileText size={14}/>Export PDF</button><button className="demo-secondary" aria-label="Export CSV" disabled={disabled} onClick={exportCsv}><Download size={14}/>CSV</button></div>}>
    <h1 className="sr-only">Report & Analytics</h1><div className={`report-workbench ${collapsed?"report-menu-collapsed":""}`}>
      <aside className="report-sidebar" aria-label="Report navigation"><div className="report-menu-title"><span>REPORT MENU</span><button aria-label={collapsed?"Expand report menu":"Collapse report menu"} onClick={()=>setCollapsed(v=>!v)}>{collapsed?<PanelLeftOpen size={15}/>:<PanelLeftClose size={15}/>}</button></div>
        {!collapsed&&<label className="report-menu-search"><Search size={13}/><input type="search" aria-label="Find report" placeholder="Find report…" value={menuQuery} onChange={e=>setMenuQuery(e.target.value)}/></label>}
        <nav aria-label="Report menu">{[...new Set(visible.map(r=>r.group))].map(group=><div key={group} className="report-menu-group">{!collapsed&&<h2>{group}</h2>}{visible.filter(r=>r.group===group).map(r=>{const Icon=icons[reportCatalog.findIndex(x=>x.id===r.id)];return <button key={r.id} title={r.label} aria-label={r.label} aria-current={view===r.id?"page":undefined} onClick={()=>navigate(r.id)}><Icon size={15}/>{!collapsed&&<span>{r.label}</span>}{!collapsed&&r.id==="expiry"&&data&&<small>{data.dashboard.expiringContracts}</small>}</button>;})}</div>)}</nav>{!visible.length&&<p className="report-empty">No matching reports.</p>}<footer>{!collapsed&&<span>AOT Report Catalog</span>}<strong>{reportCatalog.length}{!collapsed?" Reports":""}</strong></footer>
      </aside>
      <div className="report-main"><div className="report-menu-mobile"><label>Report menu<select aria-label="Choose report" value={view} onChange={e=>navigate(e.target.value as ReportId)}>{reportCatalog.map(r=><option value={r.id} key={r.id}>{r.label}</option>)}</select></label></div>
        <div className="report-print-heading"><h1>{selected.label}</h1><p>DEMO DATA · As of {data?.asOf} · {filters.building||"All buildings"} · {filters.floor}</p></div>
        <section className="report-controls" aria-label="Report filters"><label className="report-filter-search">Search<input type="search" aria-label={view==="history"?"Search contract space ID":view==="overview"||view==="zoning"?"Search revenue report":"Search report rows"} placeholder={view==="audit"?"User, IP, action, details…":"Space, shop, tenant, contract, location…"} value={filters.query??""} onChange={e=>update("query",e.target.value)}/></label>
          {view!=="audit"&&<>{select("building","Report building",[{value:"",label:"All Buildings"},...buildings.map(b=>({value:b,label:b}))])}{select("floor","Report floor",[{value:"all",label:"All Floors + Pier / Bus Gate"},{value:"main",label:"Main Floors (1–4)"},...floors.map(f=>({value:f,label:f}))])}</>}
          {["overview","revenue","vacancy","concession"].includes(view)&&<label>Revenue year<select aria-label="Revenue year" value={filters.year} onChange={e=>update("year",Number(e.target.value))}>{(data?.options.years??[filters.year!]).map(y=><option key={y}>{y}</option>)}</select></label>}
          {["overview","zoning","concession","expiry"].includes(view)&&select("zoning","Report zoning",[{value:"",label:"All Business Types"},...(data?.options.zonings??[]).map(z=>({value:z,label:z}))])}
          {view==="concession"&&<label>Calculation month<input aria-label="Calculation month" type="month" value={filters.month??data?.calculationMonth??""} onChange={e=>update("month",e.target.value||undefined)}/></label>}
          {view==="concession"&&select("billingRule","Billing rule",[{value:"",label:"All Billing Rules"},...['fixed-only','max-share-minimum','share-only','minimum-only'].map(v=>({value:v,label:v}))])}
          {view==="occupancy"&&select("occupancyBand","Occupancy band",[{value:"",label:"All Occupancy Rates"},{value:"below80",label:"Below 80%"},{value:"80plus",label:"80% and above"},{value:"full",label:"100%"}])}
          {view==="vacancy"&&select("status","Space status",[{value:"",label:"Vacant + On Process"},{value:"Vacant",label:"Vacant"},{value:"On Process",label:"On Process"}])}
          {view==="expiry"&&select("expiryTier","Alert tier",[{value:"",label:"All Alert Tiers"},{value:"30",label:"≤30 days"},{value:"60",label:"31–60 days"},{value:"90",label:"61–90 days"}])}
          {view==="history"&&select("transition","Transition",[{value:"",label:"All Transitions"},...['merge','split','restored','new-operator','renewal','unknown'].map(v=>({value:v,label:v}))])}
          {view==="audit"&&<>{select("auditModule","Audit module",[{value:"",label:"All Modules"},...(data?.options.auditModules??[]).map(v=>({value:v,label:v}))])}{select("auditAction","Audit action",[{value:"",label:"All Actions"},...(data?.options.auditActions??[]).map(v=>({value:v,label:v}))])}{select("auditDays","Audit range",[{value:"30",label:"Last 30 days"},{value:"90",label:"Last 90 days"},{value:"all",label:"All retained events"}])}</>}
          <button className="demo-secondary" onClick={()=>setFilters(defaults())}>Reset</button>{["overview","zoning"].includes(view)&&<button className="demo-secondary" aria-label={filters.sort==="desc"?"Sort A to Z":"Sort Z to A"} onClick={()=>update("sort",filters.sort==="desc"?"asc":"desc")}>A–Z ↕</button>}
        </section>
        <p className="report-live" role="status">{loading?"Updating reports…":`Report data ready · DEMO DATA · As of ${data?.asOf??"—"} · ${data?.readSources.join(", ")??""}`}</p>
        {(error||notice)&&<div className={`report-feedback ${error?"error":""}`} role={error?"alert":"status"}>{error||notice}{error&&<button className="demo-secondary" onClick={retry}>Retry</button>}</div>}
        {data&&<ReportViews view={view} data={data} logos={logos} colors={colors} navigate={navigate}/>}
      </div>
    </div>
  </DemoPageFrame>;
}
