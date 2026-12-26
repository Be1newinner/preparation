export type Rule =
  | { algorithm: "fixed-window"; maxRequests: number; windowMs: number }
  | { algorithm: "sliding-log"; maxRequests: number; windowMs: number }
  | { algorithm: "token-bucket"; capacity: number; refillPerSecond: number };

export function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be a positive number, got ${value}`);
}

export function assertPositiveInteger(name: string, value: number): void {
  assertPositive(name, value);
  if (!Number.isInteger(value)) throw new RangeError(`${name} must be an integer, got ${value}`);
}
