import { Router, type IRouter } from "express";
import authRouter from "./auth";
import dashboardRouter from "./dashboard";
import analyticsRouter from "./analytics";
import usersRouter from "./users";
import videosRouter from "./videos";
import subscriptionsRouter from "./subscriptions";
import settingsRouter from "./settings";
import logsRouter from "./logs";
import apiStatusRouter from "./apiStatus";

const router: IRouter = Router();

router.use(authRouter);
router.use(dashboardRouter);
router.use(analyticsRouter);
router.use(usersRouter);
router.use(videosRouter);
router.use(subscriptionsRouter);
router.use(settingsRouter);
router.use(logsRouter);
router.use(apiStatusRouter);

export default router;
