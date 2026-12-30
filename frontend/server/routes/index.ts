import { Router } from "express";
import { dsaRouter } from "@server/features/dsa/dsa.route";
import { documentsRouter } from "@server/features/documents/documents.route";
import { reviewRouter } from "@server/features/review/review.route";
import { checkInsRouter } from "@server/features/checkins/checkins.route";
import { designRouter } from "@server/features/design/design.route";
import { storiesRouter } from "@server/features/stories/stories.route";
import { schedulerRouter } from "@server/features/scheduler/scheduler.route";
import { teamRouter } from "@server/features/team/team.route";
import { programRouter } from "@server/features/program/program.route";
import { chatRouter } from "@server/features/chat/chat.route";
import { remindersRouter } from "@server/features/reminders/reminders.route";
import { annotationsRouter } from "@server/features/annotations/annotations.route";
import { boardsRouter } from "@server/features/boards/boards.route";
import { conceptsRouter } from "@server/features/concepts/concepts.route";
import { voiceRouter } from "@server/features/voice/voice.route";
import { browserTabsRouter } from "@server/features/browser-tabs/browser-tabs.route";
import { cacheRouter } from "@server/routes/cache.route";

/**
 * Central API Router
 *
 * All feature routers are registered here and mounted under /api/v1 in index.ts.
 * To add a new feature, import its router and add it below.
 *
 * Example:
 *   import { orderRouter } from "@server/features/order/order.route";
 *   apiRouter.use("/orders", orderRouter);
 */
export const apiRouter = Router();

apiRouter.use("/dsa", dsaRouter);
apiRouter.use("/documents", documentsRouter);
apiRouter.use("/review", reviewRouter);
apiRouter.use("/check-ins", checkInsRouter);
apiRouter.use("/design", designRouter);
apiRouter.use("/stories", storiesRouter);
apiRouter.use("/scheduler", schedulerRouter);
apiRouter.use("/team", teamRouter);
apiRouter.use("/program", programRouter);
apiRouter.use("/chat", chatRouter);
apiRouter.use("/reminders", remindersRouter);
apiRouter.use("/annotations", annotationsRouter);
apiRouter.use("/boards", boardsRouter);
apiRouter.use("/concepts", conceptsRouter);
apiRouter.use("/voice", voiceRouter);
apiRouter.use("/browser-tabs", browserTabsRouter);
apiRouter.use("/cache", cacheRouter);
