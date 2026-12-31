/** The picks worth doing from the extra-depth weeks (13–17); the rest of those weeks is optional. LC numbers. */
const MUST_DO = new Set([542, 743, 752, 64, 72, 1268, 227, 1094, 295, 1482]);

export const isMustDo = (lcNumber: number | null) => lcNumber !== null && MUST_DO.has(lcNumber);
