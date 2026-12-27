import { z } from "zod";
export const documentIdentifier = z.string().uuid();
