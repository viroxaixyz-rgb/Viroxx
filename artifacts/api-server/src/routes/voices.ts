import { Router, type IRouter } from "express";
import { listVoices } from "../services/voiceService";

const router: IRouter = Router();

const VIDEO_TEMPLATES = [
  {
    id: "motivational-short",
    name: "Motivational Reel",
    description: "High-energy motivational content for Shorts with powerful hooks",
    tone: "motivational" as const,
    format: "shorts" as const,
    thumbnail: "gradient-purple",
    exampleHook: "Your excuses are killing your dreams. Stop. Now.",
  },
  {
    id: "facts-short",
    name: "Viral Facts",
    description: "Mind-blowing facts presented in a quick, engaging format",
    tone: "educational" as const,
    format: "shorts" as const,
    thumbnail: "gradient-blue",
    exampleHook: "99% of people don't know this about...",
  },
  {
    id: "story-long",
    name: "Story Time",
    description: "Compelling long-form storytelling that keeps viewers hooked",
    tone: "storytelling" as const,
    format: "long" as const,
    thumbnail: "gradient-orange",
    exampleHook: "This one decision changed everything...",
  },
  {
    id: "educational-long",
    name: "Deep Dive",
    description: "In-depth educational content with clear explanations and examples",
    tone: "educational" as const,
    format: "long" as const,
    thumbnail: "gradient-green",
    exampleHook: "Everything you thought you knew about this is wrong.",
  },
  {
    id: "funny-short",
    name: "Comedy Clip",
    description: "Funny, relatable content designed to go viral",
    tone: "funny" as const,
    format: "shorts" as const,
    thumbnail: "gradient-yellow",
    exampleHook: "When you realize you've been doing it wrong your whole life...",
  },
  {
    id: "hinglish-short",
    name: "Hinglish Viral",
    description: "Desi content in Hinglish for Indian audiences",
    tone: "hinglish" as const,
    format: "shorts" as const,
    thumbnail: "gradient-red",
    exampleHook: "Yaar, yeh cheez kisi ne nahi batai!",
  },
];

router.get("/voices", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const voices = await listVoices();
  res.json({ voices });
});

router.get("/templates", (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ templates: VIDEO_TEMPLATES });
});

export default router;
