/** The prep API (server/app.ts): Express, served by Next. See server/next-handler.ts. */
import { expressHandler } from "@server/next-handler";

// Read statically by Next, so it must be a literal here (not a re-export).
// Express parses bodies itself; a grader call can take a couple of minutes; chat streams.
export const config = {
  api: { bodyParser: false, externalResolver: true, responseLimit: false },
  maxDuration: 300,
};

export default expressHandler;
