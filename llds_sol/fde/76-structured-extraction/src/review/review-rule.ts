/** Returns a reason for a person to look at it, or null when it's fine. */
export type ReviewRule<T> = (value: T, sourceText: string) => string | null;
