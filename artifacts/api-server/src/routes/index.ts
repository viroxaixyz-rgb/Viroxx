import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import videosRouter from "./videos";
import imagesRouter from "./images";
import subscriptionRouter from "./subscription";
import voicesRouter from "./voices";
import storageRouter from "./storage";
import adminRouter from "./admin/index";
import studioRouter from "./studio";
import projectsRouter from "./projects";
import usageRouter from "./usage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(imagesRouter);
router.use(videosRouter);
router.use(subscriptionRouter);
router.use(voicesRouter);
router.use(storageRouter);
router.use(adminRouter);
router.use(studioRouter);
router.use(projectsRouter);
router.use(usageRouter);

export default router;
