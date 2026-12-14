import { NextRequest } from "next/server";

type Handler = (req: NextRequest) => Promise<Response>;

export async function call(handler: Handler, path: string, opts: { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> } = {}) {
  const h = new Headers(opts.headers ?? {});
  if (opts.body !== undefined) h.set("content-type", "application/json");
  if (opts.cookie) h.set("cookie", opts.cookie);
  const req = new NextRequest(new URL(path, "http://localhost"), {
    method: opts.method ?? "POST",
    headers: h,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const t0 = performance.now();
  const res = await handler(req);
  const ms = performance.now() - t0;
  const text = await res.text();
  return { status: res.status, json: JSON.parse(text || "{}"), text, setCookie: res.headers.get("set-cookie") ?? "", ms };
}

export const cookieOf = (setCookie: string) => setCookie.split(";")[0];
