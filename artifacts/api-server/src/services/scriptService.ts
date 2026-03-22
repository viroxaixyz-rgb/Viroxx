import { GoogleGenerativeAI } from "@google/generative-ai";
import { logger } from "../lib/logger";

interface ScriptOptions {
  topic: string;
  tone: "motivational" | "storytelling" | "educational" | "funny" | "hinglish";
  format: "shorts" | "long";
  viralHook?: boolean;
  customScript?: string | null;
  language?: string | null;
}

interface GeneratedScript {
  hook: string;
  script: string;
  scenes: string[];
  searchKeywords: string[];
}

const TONE_PROMPTS: Record<string, string> = {
  motivational: "Write in an inspiring, energetic tone that pumps up the viewer and motivates action.",
  storytelling: "Write as a compelling narrative with a clear beginning, middle, and end.",
  educational: "Write in a clear, informative tone with facts and explanations that teach the viewer.",
  funny: "Write with humor, witty observations, and entertaining commentary.",
  hinglish: "Write in Hinglish (a mix of Hindi and English), using common phrases like 'Yaar', 'Bilkul', 'Ekdum', 'Bhai', etc. Keep it conversational and relatable to Indian audiences.",
};

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  es: "Spanish",
  fr: "French",
  hi: "Hindi",
  pt: "Portuguese",
  de: "German",
  ja: "Japanese",
  ar: "Arabic",
};

export async function generateScript(options: ScriptOptions): Promise<GeneratedScript> {
  const { topic, tone, format, viralHook = true, customScript, language } = options;

  if (customScript && customScript.trim().length > 0) {
    const words = customScript.trim().split(/\s+/);
    const hook = words.slice(0, 15).join(" ");
    const keywordCandidates = topic.split(/\s+/).filter((w) => w.length > 3);
    return {
      hook,
      script: customScript.trim(),
      scenes: [`Custom script: ${customScript.slice(0, 100)}`],
      searchKeywords: keywordCandidates.slice(0, 5).length > 0
        ? keywordCandidates.slice(0, 5)
        : [topic.split(" ")[0], "inspiring", "success"],
    };
  }

  const isShorts = format === "shorts";
  const targetDuration = isShorts ? "30-60 seconds" : "3-7 minutes";
  const wordCount = isShorts ? "80-120 words" : "400-700 words";
  const langName = LANGUAGE_NAMES[language ?? "en"] ?? "English";

  const systemInstruction = `You are an expert viral video scriptwriter. ${TONE_PROMPTS[tone]}

You must respond with ONLY valid JSON in this exact format:
{
  "hook": "The powerful first 3-second line that grabs attention",
  "script": "The full video script",
  "scenes": ["scene 1 description", "scene 2 description", ...],
  "searchKeywords": ["keyword1", "keyword2", ...]
}

Rules:
- The hook must be a single powerful, attention-grabbing line (max 15 words)
- The script should be ${wordCount} (for ${targetDuration} video)
- Break the content into ${isShorts ? "3-5" : "8-15"} scenes
- searchKeywords are 3-5 specific terms for finding stock footage (always in English regardless of script language)
- Write the hook and script in ${langName}
- Do not include any text outside the JSON`;

  const userPrompt = `Create a ${format === "shorts" ? "Shorts" : "long-form"} video script about: "${topic}"${viralHook ? "\n\nMake the hook especially viral and powerful - it must hook the viewer in the first 3 seconds!" : ""}`;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    logger.warn("GEMINI_API_KEY not set, using mock script");
    return getMockScript(topic, tone, format);
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction,
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
        temperature: 0.8,
      },
    });

    const result = await model.generateContent(userPrompt);
    const content = result.response.text();
    if (!content) throw new Error("No content from Gemini");

    const parsed = JSON.parse(content) as GeneratedScript;

    if (
      typeof parsed.hook !== "string" ||
      typeof parsed.script !== "string" ||
      !Array.isArray(parsed.scenes) ||
      !Array.isArray(parsed.searchKeywords)
    ) {
      throw new Error("Gemini response missing required script fields");
    }

    return parsed;
  } catch (err) {
    logger.error({ err }, "Script generation failed, using mock");
    return getMockScript(topic, tone, format);
  }
}

function getMockScript(topic: string, tone: string, format: string): GeneratedScript {
  const isShorts = format === "shorts";
  return {
    hook: `You won't believe what ${topic} can do for you!`,
    script: `${tone === "hinglish" ? "Yaar, " : ""}Did you know that ${topic} is one of the most fascinating subjects in the world? Let's explore why this matters to you and how it can change your life. ${isShorts ? "Stay till the end!" : "In this video, we'll dive deep into everything you need to know.\n\nFirst, let's understand the basics. ${topic} has been around for centuries, shaping our world in countless ways.\n\nSecondly, the impact is undeniable. Research shows that understanding ${topic} can improve your life significantly.\n\nFinally, here's what you can do right now to take action and make the most of this knowledge."}`,
    scenes: isShorts
      ? [
          `Dynamic text overlay: "You won't believe this..."`,
          `Relevant footage of ${topic}`,
          `Person reacting with amazement`,
          `Key statistics or facts displayed`,
          `Call to action screen`,
        ]
      : [
          `Dramatic intro with title card: ${topic}`,
          `Expert explaining the concept`,
          `Historical footage or animations`,
          `Real-world examples and case studies`,
          `Interview clips or testimonials`,
          `Data visualization and charts`,
          `Practical tips and demonstrations`,
          `Conclusion and call to action`,
        ],
    searchKeywords: [topic.split(" ")[0], "inspiring", "success", "motivation", "lifestyle"],
  };
}
