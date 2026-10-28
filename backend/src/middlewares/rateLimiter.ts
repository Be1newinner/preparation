import rateLimit from "express-rate-limit";

/**
 * Global rate limiter — applied to ALL routes.
 *
 * Allows 100 requests per 15 minutes per IP.
 * Adjust `max` and `windowMs` based on your API's expected traffic.
 */
export const globalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  standardHeaders: true, // Returns RateLimit-* headers (RFC 6585)
  legacyHeaders: false,  // Disables X-RateLimit-* headers
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again in 15 minutes.",
  },
  skipSuccessfulRequests: false,
  // The dashboard and Claude's skills call from this machine; limit only remote callers
  skip: (req) => ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip ?? ""),
});
