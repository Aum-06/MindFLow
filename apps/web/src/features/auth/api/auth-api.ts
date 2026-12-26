export class AuthRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function authRequest<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      signal,
      headers:
        body === undefined
          ? undefined
          : { "Content-Type": "application/json", "X-MindFlow-Request": "1" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AuthRequestError("Could not connect. Check your connection and try again.", 0);
  }
  if (!response.ok) {
    if (response.status === 401 && path === "login")
      throw new AuthRequestError("Invalid email or password.", response.status);
    if (response.status === 400)
      throw new AuthRequestError(
        path === "register"
          ? "Check your name, email and password and try again."
          : "Check your email and password and try again.",
        response.status,
      );
    if (response.status === 429)
      throw new AuthRequestError("Too many attempts. Please wait and try again.", response.status);
    if (response.status === 403)
      throw new AuthRequestError(
        "The request was rejected. Refresh the page and try again.",
        response.status,
      );
    throw new AuthRequestError("The service is unavailable. Please try again.", response.status);
  }
  return response.json() as Promise<T>;
}
export async function submitAuth<T>(path: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  let timeout = 0;
  try {
    return await Promise.race([
      authRequest<T>(path, body, controller.signal),
      new Promise<never>((_resolve, reject) => {
        timeout = window.setTimeout(() => {
          reject(
            new Error("We couldn't confirm the request. Check your connection, then try again."),
          );
          controller.abort();
        }, 15000);
      }),
    ]);
  } finally {
    window.clearTimeout(timeout);
  }
}
