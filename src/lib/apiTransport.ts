export const apiMode = process.env.NEXT_PUBLIC_API_MODE === "real" ? "real" : "mock";
export function apiPath(mockPath: string) {
  if(apiMode==="mock")return mockPath;
  const base=process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/,"");
  if(!base)throw new Error("Real API mode requires NEXT_PUBLIC_API_BASE_URL (ending with /api/v1).");
  return base+mockPath.replace(/^\/api\/mock/,"");
}

type ApiJson = Record<string, unknown> & { error?: { message?: string; code?: string }; demo?: boolean };

export class ApiResponseError extends Error {
  constructor(message: string, readonly status: number, readonly requestId?: string) {
    super(message);
    this.name = "ApiResponseError";
  }
}

/** Do not parse an upstream HTML error/SPA fallback as a JSON API response. */
export async function readApiJson<T = ApiJson>(response: Response): Promise<T> {
  const type = response.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() ?? "";
  const ray = response.headers.get("cf-ray");
  const requestId = ray && /^[a-zA-Z0-9-]{1,100}$/.test(ray) ? ray : undefined;
  const suffix = `HTTP ${response.status}${requestId ? `; request ${requestId}` : ""}`;
  const fail = (message: string): never => { throw new ApiResponseError(`${message} (${suffix}).`, response.status, requestId); };
  if (type !== "application/json" && !/^application\/[a-z0-9.+-]+\+json$/.test(type)) {
    return fail("The API returned a non-JSON response. Retry; if it persists, check the server/deployment logs");
  }
  let data: unknown;
  try { data = await response.json(); }
  catch (error) {
    // Preserve cancellation/network failures rather than classifying them as invalid JSON.
    if (!(error instanceof SyntaxError)) throw error;
    return fail("The API returned invalid JSON. Retry; if it persists, check the server/deployment logs");
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return fail("The API returned an unexpected JSON shape");
  if (!response.ok) {
    const error = (data as ApiJson).error;
    const message = error && typeof error.message === "string" ? error.message : "The API request failed";
    return fail(message);
  }
  return data as T;
}

/** Opt-in for side-effect-free queries only, including the commercial snapshot POST. */
export async function fetchReadOnlyJson<T = ApiJson>(url: string, init: RequestInit = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { return await readApiJson<T>(await fetch(url, init)); }
    catch (error) {
      const transient = error instanceof TypeError || error instanceof ApiResponseError &&
        [500, 502, 503, 504, 520, 521, 522, 523, 524].includes(error.status);
      if (attempt || !transient || init.signal?.aborted) throw error;
      await new Promise<void>((resolve, reject) => {
        const signal = init.signal;
        const abort = () => { clearTimeout(timer); signal?.removeEventListener("abort", abort); reject(signal?.reason); };
        const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, 300);
        signal?.addEventListener("abort", abort, { once: true });
        if (signal?.aborted) abort();
      });
    }
  }
}
