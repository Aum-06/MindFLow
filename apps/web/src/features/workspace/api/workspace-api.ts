export class SignedOut extends Error {}

export async function request(path: string, init: RequestInit = {}) {
  const options = { ...init, credentials: "same-origin" as const };
  let response = await fetch(path, options);
  if (response.status === 401) {
    const refresh = await fetch("/api/auth/refresh", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
      body: "{}",
    });
    if (refresh.status === 401) throw new SignedOut();
    if (!refresh.ok) throw new Error("Session renewal failed");
    response = await fetch(path, options);
    if (response.status === 401) throw new SignedOut();
  }
  return response;
}
export const jsonPost = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
  body: JSON.stringify(body),
});
