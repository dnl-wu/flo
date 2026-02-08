import { createHash } from "crypto";
import { config } from "../config.js";

export function hashClientId(clientId: string): string {
  return createHash("sha256")
    .update(clientId + config.serverSalt)
    .digest("hex");
}
