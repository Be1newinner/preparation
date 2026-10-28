import { allowResponse } from "./types.ts";
import { memory } from "./db.ts";
import { request_limit_per_window, windowTime } from "./config.ts";

export function rateLimiter(
  clientId: string,
  injectedTimeInMs: number,
): allowResponse {
  const response = {
    allowed: true,
    retryAfterMs: 0,
  };

  if (!(clientId in memory)) {
    memory[clientId] = [injectedTimeInMs];

    return response;
  }

  const nextRequestAllowedAt = memory[clientId][0] + windowTime;

  if (memory[clientId].length === request_limit_per_window) {
    if (nextRequestAllowedAt < injectedTimeInMs){
        memory[clientId].splice(0, 1);

        memory[clientId].push(injectedTimeInMs);

        return response;
    } else {
        response.retryAfterMs = injectedTimeInMs - nextRequestAllowedAt;
        response.allowed = false;
        return response;
    }


  } else {
    memory[clientId].push(injectedTimeInMs);

    return response;
  }

  response.retryAfterMs = injectedTimeInMs - nextRequestAllowedAt;
  response.allowed = false;
  return response;
}
