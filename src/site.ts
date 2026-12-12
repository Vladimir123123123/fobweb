import { config } from "./config.js";

export type ApiResult<T> = { status: number; data: T | null };

export async function site<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${config.siteOrigin}${path}`, {
      method,
      headers: {
        accept: "application/json",
        "x-bot-key": config.botKey,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(25_000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`${method} ${path}: ${message}`);
  }
  const text = await response.text();
  if (!text) return { status: response.status, data: null };
  try {
    return { status: response.status, data: JSON.parse(text) as T };
  } catch {
    return { status: response.status, data: null };
  }
}

const authWarned = new Set<string>();

/** 404 на служебном маршруте значит, что ключ бота не принят. */
export function rejected(name: string, status: number) {
  if (status !== 404 && status !== 401 && status !== 403) return false;
  if (!authWarned.has(name)) {
    authWarned.add(name);
    console.error(`[${name}] сайт не принял ключ бота (${status}). Проверьте BOT_API_KEY.`);
  }
  return true;
}
