/** Route parameters arrive as a string, or an array when repeated; these read them safely. */

export const firstParam = (raw: unknown): string | null => {
  const s = Array.isArray(raw) ? raw[0] : raw;
  return typeof s === "string" && s !== "" ? s : null;
};

/** A positive whole number from a route parameter, else null. */
export const positiveInt = (raw: unknown): number | null => {
  const s = firstParam(raw);
  return s !== null && /^\d{1,9}$/.test(s) && Number(s) > 0 ? Number(s) : null;
};
