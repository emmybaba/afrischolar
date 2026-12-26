import { Router, type IRouter } from "express";
import healthRouter from "./health";
import catalogRouter from "./catalog";
import profileRouter from "./profile";
import citationsRouter from "./citations";
import collaborationsRouter from "./collaborations";
import manuscriptsRouter from "./manuscripts";

const router: IRouter = Router();

router.use(healthRouter);
router.use(catalogRouter);
router.use(profileRouter);
router.use(citationsRouter);
router.use(collaborationsRouter);
router.use(manuscriptsRouter);

export default router;
