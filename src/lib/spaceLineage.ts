import { rentableArea,geometryAreaSqm } from "./planDomain";
import type { Block, DocumentData, Point, SpaceChange } from "@/types/editor";
import { createBlockId } from "./seed";
import { spaceCodeKey } from "./spaceCodes";
import { footprintsIntersect, mergeGeometry, polygonGeometry, sameFootprint, validatePartition } from "./spaceTopology";

export type ChangeDetails = { actor: string; reason: string;resultUsage?:Block["usage"] };
export type SplitRequest = { restore: true } | { pieces: Point[][] } | { geometries: Block["geometry"][] };

export function knownSpaces(plan: DocumentData) {
  const owners = new Map<string, Block>();
  for (const change of plan.spaceChanges ?? []) {
    for (const space of [...change.before, ...change.after]) owners.set(spaceCodeKey(space.spaceCode), space);
  }
  for (const space of [...(plan.retiredSpaces??[]),...plan.blocks]) owners.set(spaceCodeKey(space.spaceCode), space);
  return owners;
}

export function assertSpaceIdentity(plan: DocumentData) {
  const owners = new Map<string, string>();
  const codesById = new Map<string, string>();
  for (const space of [...(plan.spaceChanges ?? []).flatMap(change => [...change.before, ...change.after]), ...(plan.retiredSpaces??[]), ...plan.blocks]) {
    const code = spaceCodeKey(space.spaceCode);
    const owner = owners.get(code);
    if (owner && owner !== space.id) throw new Error(`Space ID "${space.spaceCode}" belongs to a different space in this floor's history.`);
    const previous = codesById.get(space.id);
    if (previous && previous !== code) throw new Error("Space IDs with Merge / Split history cannot be renamed.");
    owners.set(code, space.id);
    codesById.set(space.id, code);
  }
}

export function assertPreservesSpaceHistory(previous: DocumentData, next: DocumentData) {
  for(const retired of previous.retiredSpaces??[]){if(![...(next.retiredSpaces??[]),...next.blocks].some(b=>b.id===retired.id&&b.spaceCode===retired.spaceCode))throw new Error("This update would erase a reserved retired Space ID.");}
  const changes = new Map(next.spaceChanges?.map(change => [change.id, change]));
  for (const saved of previous.spaceChanges ?? []) {
    const candidate = changes.get(saved.id);
    if (!candidate || JSON.stringify({ ...saved, reverted: undefined }) !== JSON.stringify({ ...candidate, reverted: undefined })) {
      throw new Error("This update would replace saved Merge / Split history.");
    }
  }
}

export function reconcileSpaceHistory(current: DocumentData, snapshot: DocumentData): DocumentData {
  const entries = new Map(snapshot.spaceChanges?.map(change => [change.id, change]));
  const changes = (current.spaceChanges ?? []).map(change => entries.get(change.id) ?? { ...change, reverted: true });
  return { ...snapshot,meta:{...snapshot.meta,revision:current.meta.revision},retiredSpaces:[...new Map([...(current.retiredSpaces??[]),...(snapshot.retiredSpaces??[])].map(b=>[b.id,b])).values()].filter(b=>!snapshot.blocks.some(a=>a.id===b.id)), spaceChanges: changes };
}

function freshBlock(template: Block, geometry: Block["geometry"], reserved: Set<string>): Block {
  let sequence = 1;
  let spaceCode: string;
  do { spaceCode = `N${String(sequence++).padStart(2, "0")}`; } while (reserved.has(spaceCodeKey(spaceCode)));
  reserved.add(spaceCodeKey(spaceCode));
  return { ...template, id: createBlockId(), spaceCode, geometry, drawingCode:undefined, drawingAreaSqm:undefined, sourceDrawingId:undefined, locked: false };
}

function selectedSpaces(plan: DocumentData, codes: string[]) {
  const wanted = new Set(codes.map(spaceCodeKey));
  const spaces = plan.blocks.filter(block => wanted.has(spaceCodeKey(block.spaceCode)));
  if (wanted.size !== codes.length || spaces.length !== codes.length || spaces.some(block => block.locked || !block.visible)) {
    throw new Error("Select distinct, visible, unlocked spaces on this floor.");
  }
  return codes.map(code => spaces.find(block => spaceCodeKey(block.spaceCode) === spaceCodeKey(code))!);
}

function applyChange(plan: DocumentData, kind: SpaceChange["kind"], before: Block[], after: Block[], details: ChangeDetails, restoresMergeId?: string) {
  const actor = details.actor.trim(), reason = details.reason.trim();
  if (!actor || actor.length > 100 || !reason || reason.length > 500) throw new Error("Enter an operator and a reason (up to 500 characters).");
  const removed = new Set(before.map(block => block.id));
  const otherSpaces = plan.blocks.filter(block => !removed.has(block.id));
  if (after.some(block => otherSpaces.some(other => footprintsIntersect(block.geometry, other.geometry)))) {
    throw new Error("The result would overlap another space on this floor.");
  }
  const change: SpaceChange = {
    id: createBlockId(), kind, occurredAt: new Date().toISOString(), actor, reason,
    before: structuredClone(before), after: structuredClone(after), ...(restoresMergeId && { restoresMergeId }),
  };
  const updated: DocumentData = {
    ...plan, blocks: [...otherSpaces, ...after], spaceChanges: [...(plan.spaceChanges ?? []), change],
  };
  assertSpaceIdentity(updated);
  return { plan: updated, change };
}

function reservedCodes(plan: DocumentData, extra: Iterable<string>) {
  return new Set([...knownSpaces(plan).keys(), ...Array.from(extra, spaceCodeKey)]);
}

export function mergeSpaces(plan: DocumentData, codes: string[], details: ChangeDetails, reserved: Iterable<string> = []) {
  const before = selectedSpaces(plan, codes);
  const geometry = mergeGeometry(before);
  const block = freshBlock(before[0], geometry, reservedCodes(plan, reserved));
  const uses=new Set(before.map(b=>b.usage??"rentable"));if(uses.size>1&&!details.resultUsage)throw new Error("Select the result space use when merging different usage categories.");
  block.usage=details.resultUsage??before[0].usage??"rentable";
  block.rentableAreaSqm=before.reduce((n,b)=>n+rentableArea(b),0);
  block.status = before.some(space => space.status === "Occupied") ? "Occupied" :
    before.some(space => space.status === "On Process") ? "On Process" : "Vacant";
  block.tags = [...new Set(before.flatMap(space => space.tags))];
  return applyChange(plan, "merge", before, [block], details);
}

export function originalMerge(plan: DocumentData, space: Block) {
  return plan.spaceChanges?.findLast(change => !change.reverted && change.kind === "merge" && change.after[0].id === space.id);
}

export function splitSpaceGeometry(plan: DocumentData, code: string, request: SplitRequest, details: ChangeDetails, reserved: Iterable<string> = []) {
  const [source] = selectedSpaces(plan, [code]);
  const merge = originalMerge(plan, source);
  const shapes = "restore" in request ? merge?.before.map(space => space.geometry) :
    "pieces" in request ? request.pieces.map(points => polygonGeometry(points, source.geometry)) : request.geometries;
  if (!shapes) throw new Error("This space has no original merge boundaries to restore.");
  validatePartition(source.geometry, shapes);

  const restored = merge && shapes.length === merge.before.length ?
    shapes.map(shape => merge.before.find(space => sameFootprint(shape, space.geometry))) : [];
  if (merge && restored.length && restored.every((space): space is Block => Boolean(space)) && new Set(restored.map(space => space.id)).size === shapes.length) {
    return applyChange(plan, "split", [source], structuredClone(restored), details, merge.id);
  }
  const used = reservedCodes(plan, reserved);
  const pieces=shapes.map(shape => freshBlock(source, shape, used));
  if(source.rentableAreaSqm!==undefined){const total=pieces.reduce((n,b)=>n+geometryAreaSqm(b),0);let allocated=0;pieces.forEach((b,i)=>{b.rentableAreaSqm=i===pieces.length-1?source.rentableAreaSqm!-allocated:source.rentableAreaSqm!*geometryAreaSqm(b)/total;allocated+=b.rentableAreaSqm;});}
  return applyChange(plan, "split", [source], pieces, details);
}

export function traceSpace(plan: DocumentData, code: string) {
  const key = spaceCodeKey(code);
  const changes = plan.spaceChanges ?? [];
  const origin = changes.flatMap(change => [...change.before, ...change.after]).find(space => spaceCodeKey(space.spaceCode) === key);
  const current = new Set([key]);
  const visited = new Set([key]);
  const history: SpaceChange[] = [];
  for (const change of changes) {
    const sources = change.before.map(space => spaceCodeKey(space.spaceCode));
    const targets = change.after.map(space => spaceCodeKey(space.spaceCode));
    const follows = sources.some(source => current.has(source));
    if (!follows && !targets.some(target => current.has(target))) continue;
    history.push(change);
    if (!follows || change.reverted) continue;
    sources.forEach(source => current.delete(source));
    let descendants = change.after;
    if (origin && change.kind === "split" && change.before[0].id !== origin.id) {
      const restored = change.after.find(space => space.id === origin.id);
      const mapped = restored ? [restored] : change.after.filter(space => footprintsIntersect(origin.geometry, space.geometry));
      if (mapped.length) descendants = mapped;
    }
    descendants.forEach(space => {
      const id = spaceCodeKey(space.spaceCode);
      current.add(id);
      visited.add(id);
    });
  }
  return { currentSpaces: plan.blocks.filter(space => current.has(spaceCodeKey(space.spaceCode))), history, visited };
}

export function spaceHistory(plan: DocumentData, code: string) {
  const key = spaceCodeKey(code);
  const spaces = knownSpaces(plan);
  const space = spaces.get(key);
  if (!space) return null;
  const { currentSpaces, history: direct } = traceSpace(plan, code);
  const related = new Set(direct.map(change => change.id));
  if (direct.length) {
    for (const other of spaces.keys()) {
      if (other === key) continue;
      const ancestor = traceSpace(plan, other);
      if (ancestor.visited.has(key)) ancestor.history.forEach(change => related.add(change.id));
    }
  }
  const history = (plan.spaceChanges ?? []).filter(change => related.has(change.id));
  const lastChange = history.findLast(change => !change.reverted && change.before.some(item => item.id === space.id));
  const status = plan.blocks.some(item => item.id === space.id) ? "active" : plan.retiredSpaces?.some(item=>item.id===space.id)?"retired":
    lastChange?.kind === "merge" ? "merged" : "superseded";
  return { space, status, currentSpaceIds: currentSpaces.map(item => item.spaceCode), history };
}

export function contractLineage<T extends { spaceCode: string; spaceCodes?:string[] }>(plan: DocumentData, record: T) {
  const traces=[...new Set([record.spaceCode,...(record.spaceCodes??[])])].map(c=>traceSpace(plan,c));
  const currentSpaces=[...new Map(traces.flatMap(t=>t.currentSpaces).map(b=>[b.id,b])).values()];
  const history=[...new Map(traces.flatMap(t=>t.history).map(e=>[e.id,e])).values()];
  const visited=new Set(traces.flatMap(t=>[...t.visited]));
  return {
    record, contractSpaceId: record.spaceCode,
    currentSpaceIds: currentSpaces.map(space => space.spaceCode), history, visited,
  };
}
