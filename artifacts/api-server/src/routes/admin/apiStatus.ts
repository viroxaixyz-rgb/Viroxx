import { Router, type IRouter } from "express";
import { adminAuthMiddleware } from "../../middlewares/adminAuth";

const router: IRouter = Router();

router.get("/admin/api-status", adminAuthMiddleware, (_req, res) => {
  res.json({
    apis: {
      gemini: {
        configured: Boolean(process.env.GEMINI_API_KEY),
        name: "Gemini AI (Script Generation)",
      },
      elevenlabs: {
        configured: Boolean(process.env.ELEVENLABS_API_KEY),
        name: "ElevenLabs (Voiceover)",
      },
      runway: {
        configured: Boolean(process.env.RUNWAY_API_KEY),
        name: "Runway AI (Video Generation)",
      },
    },
  });
});

export default router;
