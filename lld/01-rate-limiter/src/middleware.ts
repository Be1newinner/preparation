import { rateLimiter } from "./service.ts";
import {allowResponse} from "./types.ts";

const injectedTimeInMs = Date.now(); // this can be any date for sample i have used Date.now() in ms;

export function allow(clientId: string): allowResponse {
  return rateLimiter(clientId, injectedTimeInMs);
}
