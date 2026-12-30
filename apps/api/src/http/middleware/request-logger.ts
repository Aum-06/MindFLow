import { pinoHttp, stdSerializers, type Options } from "pino-http";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Logger } from "@mindflow/observability";

/**
 * HTTP request logging with the shared Pino logger.
 *
 * Custom serializers log only what is useful for investigation (method, url, status, timing).
 * Full request/response header dumps are intentionally avoided: they add noise and risk leaking
 * non-redacted values (ENGINEERING_STANDARDS §4).
 */
export function requestLogger(logger: Logger) {
  const pathOnly = (url: string | undefined) => (url ?? "").split("?", 1)[0];
  const options: Options = {
    logger,
    genReqId: (req: IncomingMessage) => {
      const header = req.headers["x-request-id"];
      return typeof header === "string" && header.length > 0 ? header : crypto.randomUUID();
    },
    serializers: {
      req(req: IncomingMessage & { id?: string }) {
        return {
          id: req.id,
          method: req.method,
          url: pathOnly(req.url),
        };
      },
      res(res: ServerResponse) {
        return { statusCode: res.statusCode };
      },
      err: stdSerializers.err,
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    customSuccessMessage: (req, res) =>
      `${req.method ?? ""} ${pathOnly(req.url)} ${res.statusCode}`,
  };
  return pinoHttp(options);
}
