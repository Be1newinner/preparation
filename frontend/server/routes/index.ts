import { Router } from "express";
import { dsaRouter } from "@/features/dsa/dsa.route.js";
import { documentsRouter } from "@/features/documents/documents.route.js";
import { reviewRouter } from "@/features/review/review.route.js";
import { checkInsRouter } from "@/features/checkins/checkins.route.js";
import { designRouter } from "@/features/design/design.route.js";
import { storiesRouter } from "@/features/stories/stories.route.js";
import { schedulerRouter } from "@/features/scheduler/scheduler.route.js";
import { teamRouter } from "@/features/team/team.route.js";
import { programRouter } from "@/features/program/program.route.js";
import { chatRouter } from "@/features/chat/chat.route.js";
import { remindersRouter } from "@/features/reminders/reminders.route.js";

/**
 * Central API Router
 *
 * All feature routers are registered here and mounted under /api/v1 in index.ts.
 * To add a new feature, import its router and add it below.
 *
 * Example:
 *   import { orderRouter } from "@/features/order/order.route.js";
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
