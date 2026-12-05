import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  requestId: string;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** Run a function within a request/context scope. */
export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return storage.run(context, fn);
}

/** Get the current request id, if any. */
export function getRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}
