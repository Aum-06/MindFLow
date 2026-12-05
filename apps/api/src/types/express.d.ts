import "express-serve-static-core";

declare module "express-serve-static-core" {
  interface Request {
    /** Correlation id attached by the requestId middleware. */
    requestId: string;
  }
}
