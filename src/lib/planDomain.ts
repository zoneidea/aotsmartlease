import clipping, { type MultiPolygon, type Polygon } from "polygon-clipping";
import type { Block, DocumentData, Point } from "@/types/editor";
import { worldSpaceBoundary } from "./spaceCollision";
import { planUnitsPerMetre, planFrame } from "./planView";
import { footprintsIntersect } from "./spaceTopology";

const businessDateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" });
export const businessDate = (date = new Date()) => businessDateFormatter.format(date);
export const units = planUnitsPerMetre;
const ring = (points: Point[]): Polygon => [points.map(p => [p.x, p.y])];
export const polygonArea = (points: Point[]) => Math.abs(points.reduce((s, p, i) => {
  const q = points[(i + 1) % points.length]; return s + p.x * q.y - q.x * p.y;
}, 0)) / 2;
const multiArea = (polys: MultiPolygon) => polys.reduce((sum, [outer, ...holes]) => sum +
  polygonArea(outer.map(([x, y]) => ({ x, y }))) - holes.reduce((n, h) => n + polygonArea(h.map(([x, y]) => ({ x, y }))), 0), 0);
export function geometryAreaSqm(block: Block) {
  const g = block.geometry;
  if (g.type === "rectangle") return g.width * g.height / units ** 2;
  if (g.type === "rounded") { const r = Math.min(g.cornerRadius, g.width / 2, g.height / 2); return (g.width * g.height - (4 - Math.PI) * r * r) / units ** 2; }
  return polygonArea(worldSpaceBoundary(g)) / units ** 2;
}
export const rentableArea = (block: Block) => block.usage === "common" || block.usage === "closed" ? 0 : block.rentableAreaSqm ?? geometryAreaSqm(block);

function validBoundary(points: Point[]) {
  if (points.length < 3 || points.length > 4096 || points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
  const polys = clipping.union(ring(points));
  if (polys.length !== 1 || polys[0].length !== 1 || multiArea(polys) < 1 || Math.abs(multiArea(polys) - polygonArea(points)) > 0.0001) return false;
  // Explicit crossing test also rejects bow-ties with cancelling signed areas.
  const cross = (a: Point, b: Point, c: Point) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for (let i=0;i<points.length;i++) for(let j=i+2;j<points.length;j++) {
    if(i===0&&j===points.length-1)continue;
    const a=points[i],b=points[(i+1)%points.length],c=points[j],d=points[(j+1)%points.length];
    if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return false;
  }
  return true;
}
export function insideBoundary(block: Block, points?: Point[]) {
  return !points || multiArea(clipping.difference(ring(worldSpaceBoundary(block.geometry)), ring(points))) < 0.0001;
}
export type PlanIssue = { code: string; message: string; spaceId?: string };
export function validatePlan(plan: DocumentData): PlanIssue[] {
  const issues: PlanIssue[] = [];
  try { if(plan.boundary && !validBoundary(plan.boundary.points)) issues.push({code:"BOUNDARY_INVALID",message:"The floor boundary is invalid."}); }
  catch { issues.push({code:"BOUNDARY_INVALID",message:"The floor boundary is invalid."}); }
  for (let i=0;i<plan.blocks.length;i++) {
    const block=plan.blocks[i];
    try {
      if(!validBoundary(worldSpaceBoundary(block.geometry))) issues.push({code:"GEOMETRY_INVALID",spaceId:block.id,message:`${block.spaceCode}: invalid geometry.`});
      if(!insideBoundary(block,plan.boundary?.points)) issues.push({code:"OUTSIDE_BOUNDARY",spaceId:block.id,message:`${block.spaceCode}: outside the floor boundary.`});
      for(const peer of plan.blocks.slice(i+1)) if(footprintsIntersect(block.geometry,peer.geometry)) issues.push({code:"OVERLAP",spaceId:block.id,message:`${block.spaceCode} overlaps ${peer.spaceCode}.`});
    } catch { issues.push({code:"GEOMETRY_INVALID",spaceId:block.id,message:`${block.spaceCode}: invalid geometry.`}); }
  }
  return issues;
}
export function frameBoundary(plan: DocumentData): Point[] {
  const f=planFrame(plan), radians=f.rotation*Math.PI/180;
  return (f.points??[{x:0,y:0},{x:f.width,y:0},{x:f.width,y:f.height},{x:0,y:f.height}]).map(p=>{
    const x=p.x-f.offsetX,y=p.y-f.offsetY;
    return {x:f.origin.x+x*Math.cos(radians)-y*Math.sin(radians),y:f.origin.y+x*Math.sin(radians)+y*Math.cos(radians)};
  });
}
export function comparePlans(before: DocumentData, after: DocumentData) {
  const old=new Map(before.blocks.map(b=>[b.id,b])); const next=new Set(after.blocks.map(b=>b.id));
  return {added:after.blocks.filter(b=>!old.has(b.id)).map(b=>b.spaceCode),removed:before.blocks.filter(b=>!next.has(b.id)).map(b=>b.spaceCode),changed:after.blocks.filter(b=>old.has(b.id)&&JSON.stringify(b)!==JSON.stringify(old.get(b.id))).map(b=>b.spaceCode)};
}
