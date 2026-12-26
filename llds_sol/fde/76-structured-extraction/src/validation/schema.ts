export type Validated<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/** The seam: one schema per document type. Errors name the exact path, for people and for the model. */
export interface Schema<T> {
  /** Shown to the model. */
  description: string;
  validate(value: unknown): Validated<T>;
}
