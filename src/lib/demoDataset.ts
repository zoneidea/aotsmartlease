import { referencePlan } from "./referencePlans";
import baselineV2 from "../../data/seed/demo-v2-baseline.json";
import historicalV2 from "../../data/seed/historical-v2.json";
import legacyLeases from "../../data/seed/legacy-lease-snapshot.json";
import catalog from "../../data/seed/location-catalog.json";
import insightFixture from "../../data/seed/floor-plan-insights.json";
import { blankFloorDocument, seedBlock, seedDocument } from "./seed";
import { defaultZones } from "./adminMaster";
import type { Tenant } from "./commercialDemo";
import type { DocumentData } from "@/types/editor";
import { geometryAreaSqm, rentableArea } from "./planDomain";

export const demoAsOf = "2026-12-14";
export const locationCatalog = catalog;
export const sampleLocation = (building: string, floor: string) => catalog.find(l=>l.building===building&&l.floor===floor);
export function demoPlan(building: string, floor: string, full = true): DocumentData | null {
  const location=sampleLocation(building,floor);
  if(!location)return null;
  if(location.id==="t2-main-f1")return {...seedDocument(),meta:{...seedDocument().meta,locationId:location.id,datasetId:"legacy-baseline-v1"}};
  const plan=blankFloorDocument(building,floor);
  plan.meta.locationId=location.id;
  if(floor==="Floor 2"&&!full)return plan;
  const prefix=location.id.toUpperCase().replace(/-/g,"");
  const count=location.areaId?5:7;
  const blocks=Array.from({length:count},(_,i)=>{
    const z=defaultZones[i%5],column=i%3,row=Math.floor(i/3);
    const b=seedBlock(`${prefix}-${i+1}`,`DEMO ${z.name} ${i+1}`,z.name,i===2?"On Process":i>=4?"Vacant":"Occupied",
      i===5?"polygon":i===6?"curve":"rectangle",100+column*200,100+row*150,200,110,z.fill);
    b.id=`${location.id}-space-${i+1}`;b.borderColor=z.edge;b.usage=i===6?"common":"rentable";
    b.locked=i===3;b.notes="DEMO LAYOUT - not a surveyed floor plan";
    if(i===5)b.geometry.points=[{x:0,y:0},{x:200,y:0},{x:160,y:110},{x:0,y:110}];
    if(i===6)b.geometry.points=[{x:0,y:0,outX:70,outY:20},{x:200,y:0},{x:200,y:110},{x:0,y:110,inX:0,inY:70}];
    return b;
  });
  const points=[{x:50,y:50},{x:800,y:50},{x:800,y:500},{x:700,y:500},{x:700,y:600},{x:50,y:600}];
  return referencePlan({...plan,schemaVersion:2,canvas:{width:900,height:650},outline:{points},boundary:{points},blocks,
    meta:{...plan.meta,datasetId:"full-demo-v2",projectName:"DEMO LAYOUT - not a surveyed floor plan",updatedAt:`${demoAsOf}T00:00:00.000Z`},
    facilities:[{id:`${location.id}-lift`,type:"lift",iconType:"lift",floorId:floor,name:"DEMO Lift",x:740,y:100,width:30,height:30,rotation:0,labelVisible:true,details:"Illustrative, unverified location"}]},location.id);
}
export function sampleTenants(full = true): Tenant[] {
  return catalog.filter(l=>l.id!=="t2-main-f1"&&(full||l.id!=="t2-main-f2")).flatMap(location=>{
    const p=demoPlan(location.building,location.floor,true)!;
    const leases:Tenant[]=p.blocks.slice(0,4).map((b,i)=>({id:`lease-${b.id}`,spaceCode:b.spaceCode,spaceId:b.id,
      spaceCodes:i===0?[b.spaceCode,p.blocks[4].spaceCode]:[b.spaceCode],
      signingSpaceIds:i===0?[b.id,p.blocks[4].id]:[b.id],signingGeometry:[structuredClone(b),...(i===0?[structuredClone(p.blocks[4])]:[])],
      tenantName:`DEMO Operator ${location.id} ${i+1}`,shopName:b.name,contact:"demo@example.invalid",
      contractNumber:`DEMO-${location.id}-${i+1}`,contractStatus:i===1?"Expiring":i===2?"Pending":"Active",
      startDate:i===2?"2027-01-01":"2026-01-01",endDate:["2027-01-03","2027-02-02","2027-03-04","2028-12-31"][i],
      areaSqm:rentableArea(b)+(i===0?rentableArea(p.blocks[4]):0),rentalRate:600+i*100,remark:"DEMO contract - signing area is independent of later geometry",openingStatus:i===2?"not-open":"open",location:{building:location.building,floor:location.floor}}));
    return [...leases,{...structuredClone(leases[0]),id:`past-${leases[0].id}`,...(p.meta.datasetId==="reference-demo-v3"?{areaSqm:rentableArea(p.blocks[0])}:{}),spaceCodes:[leases[0].spaceCode],signingSpaceIds:[p.blocks[0].id],signingGeometry:[structuredClone(p.blocks[0])],contractNumber:`DEMO-PRIOR-${p.blocks[0].id}`,contractStatus:"Expired",startDate:"2024-01-01",endDate:"2025-12-31",openingStatus:"open"}];
  });
}
export function sampleInsights(building: string, floor: string) {
  const p=demoPlan(building,floor,true);if(!p)return null;
  if(floor==="Floor 1")return {...insightFixture,buildingId:"terminal-2",floorId:"floor-1"};
  if(p.meta.datasetId==="reference-demo-v3") {
    const tenants=sampleTenants(true).filter(t=>t.location?.building===building&&t.location.floor===floor);
    const monthly=Array.from({length:12},(_,m)=>{
      const period=new Date(Date.UTC(2025,11+m,1)).toISOString().slice(0,7);
      const asOf=new Date(Date.UTC(2025,12+m,0)).toISOString().slice(0,10);
      const amounts=new Map<string,number>();
      for(const t of tenants.filter(t=>t.startDate<=asOf&&t.endDate>=asOf&&t.contractStatus!=="Pending")) {
        const spaces=p.blocks.filter(b=>(t.spaceCodes??[t.spaceCode]).includes(b.spaceCode));
        const total=spaces.reduce((n,b)=>n+rentableArea(b),0);
        let remaining=Math.round(t.areaSqm*t.rentalRate*100);
        spaces.forEach((b,i)=>{const cents=i===spaces.length-1?remaining:Math.round(t.areaSqm*t.rentalRate*100*(total?rentableArea(b)/total:1/spaces.length));remaining-=cents;amounts.set(b.id,(amounts.get(b.id)??0)+cents/100);});
      }
      return {period,amounts};
    });
    return {...insightFixture,spaces:p.blocks.map(b=>({spaceId:b.id,photoId:insightFixture.photoByZoning[b.zoning as keyof typeof insightFixture.photoByZoning]??"retail",
      revenue:monthly.map(m=>({period:m.period,amountThb:m.amounts.get(b.id)??0})),utility:null,
      leaseHistory:tenants.filter(t=>t.contractStatus==="Expired"&&(t.spaceCodes??[t.spaceCode]).includes(b.spaceCode)).map(t=>({id:t.id,contractNumber:t.contractNumber,tenantName:t.tenantName,startDate:t.startDate,endDate:t.endDate,monthlyRentThb:t.areaSqm*t.rentalRate}))}))};
  }
  return {...insightFixture,spaces:p.blocks.map((b,i)=>({spaceId:b.id,photoId:insightFixture.photoByZoning[b.zoning as keyof typeof insightFixture.photoByZoning]??"retail",
    revenue:Array.from({length:12},(_,m)=>({period:new Date(Date.UTC(2025,11+m,1)).toISOString().slice(0,7),amountThb:20000+i*1000+m*200})),
    utility:null,leaseHistory:[{id:`prior-${b.id}`,contractNumber:`DEMO-PRIOR-${b.id}`,tenantName:"DEMO Previous operator",startDate:"2024-01-01",endDate:"2025-12-31",monthlyRentThb:12000}]}))};
}
// Explicit historical fixture; never recomputed from today's edited geometry/status.
export function historicalMetrics(plans?: DocumentData[]) {
  const leases:Tenant[]=[...(legacyLeases as Tenant[]),...sampleTenants(true)];
  return catalog.map(location=>{
    const selected=plans?.find(p=>p.meta.building===location.building&&p.meta.floor===location.floor);
    if(selected?.meta.datasetId==="full-demo-v2")return structuredClone(historicalV2.find(h=>h.locationId===location.id)!);
    const plan=demoPlan(location.building,location.floor,true)!;
    return {locationId:location.id,building:location.building,floor:location.floor,source:"DEMO historical snapshot - fixed baseline, not live geometry",periods:Array.from({length:12},(_,i)=>{
      const month=new Date(Date.UTC(2025,11+i,1));
      const period=month.toISOString().slice(0,7);
      const asOf=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).toISOString().slice(0,10);
      const active=leases.filter(t=>(t.location?.building??"Terminal 2")===location.building&&(t.location?.floor??"Floor 1")===location.floor&&t.startDate<=asOf&&t.endDate>=asOf&&t.contractStatus!=="Pending");
      const occupiedCodes=new Set(active.flatMap(t=>t.spaceCodes??[t.spaceCode]));
      const rentable=plan.blocks.filter(b=>b.usage!=="common"&&b.usage!=="closed");
      const vacant=rentable.filter(b=>!occupiedCodes.has(b.spaceCode)&&b.status!=="On Process");
      const billedThb=Math.round(active.reduce((n,t)=>n+t.areaSqm*t.rentalRate,0)*100)/100;
      return {period,asOf,vacantUnits:vacant.length,vacantSqm:vacant.reduce((n,b)=>n+rentableArea(b),0),billedThb,paidThb:Math.round(billedThb*.95*100)/100,salesThb:Math.round(billedThb*5*100)/100,spaceStates:plan.blocks.map(b=>({spaceId:b.id,spaceCode:b.spaceCode,status:occupiedCodes.has(b.spaceCode)?"Occupied":b.status==="On Process"?"On Process":"Vacant",usage:b.usage??"rentable",geometryAreaSqm:geometryAreaSqm(b),...(plan.meta.datasetId==="reference-demo-v3"?{rentableAreaSqm:rentableArea(b)}:{})})),contractIds:active.map(t=>t.id)};
    })};
  });
}

// Old browser drafts keep the signing snapshots and amounts of their original dataset.
export function sampleTenantsForPlans(plans: DocumentData[]): Tenant[] {
 const current=sampleTenants(true);
 return plans.flatMap(p=>(p.meta.datasetId==="full-demo-v2"?baselineV2.tenants as Tenant[]:current).filter(t=>t.location?.building===p.meta.building&&t.location.floor===p.meta.floor));
}
