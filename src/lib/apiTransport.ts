export const apiMode = process.env.NEXT_PUBLIC_API_MODE === "real" ? "real" : "mock";
export function apiPath(mockPath: string) {
  if(apiMode==="mock")return mockPath;
  const base=process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/,"");
  if(!base)throw new Error("Real API mode requires NEXT_PUBLIC_API_BASE_URL (ending with /api/v1).");
  return base+mockPath.replace(/^\/api\/mock/,"");
}
