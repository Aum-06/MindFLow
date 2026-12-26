export class SessionExpired extends Error {}
export async function request<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const init: RequestInit = {
    method: body === undefined ? "GET" : "POST",
    credentials: "same-origin",
    signal,
    headers:
      body === undefined
        ? undefined
        : { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  let response = await fetch(`/api/auth/${path}`, init);
  if (response.status === 401 && path !== "refresh" && path !== "deletion") {
    const refresh = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      signal,
      headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
      body: "{}",
    });
    if (refresh.status === 401) throw new SessionExpired();
    if (!refresh.ok) throw new Error("Session service unavailable");
    if (refresh.ok) response = await fetch(`/api/auth/${path}`, init);
  }
  if (response.status === 401 && path === "profile") throw new SessionExpired();
  if (!response.ok)
    throw new Error("Could not complete the request. Check your details and try again.");
  return response.json() as Promise<T>;
}
