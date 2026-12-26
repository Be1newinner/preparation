import assert from "node:assert/strict";

/** One printed line per done-when check. A failed check throws, so the demo exits with 1. */
export function check(label: string, actual: unknown, expected: unknown): void {
  assert.deepEqual(actual, expected, label);
  console.log(`✓ ${label}`);
}

export function checkThrows(label: string, action: () => unknown, message: RegExp): void {
  assert.throws(action, message, label);
  console.log(`✓ ${label}`);
}

export async function checkRejects(label: string, action: () => Promise<unknown>, message: RegExp): Promise<void> {
  await assert.rejects(action, message, label);
  console.log(`✓ ${label}`);
}
