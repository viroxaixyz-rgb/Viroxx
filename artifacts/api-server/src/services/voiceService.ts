import { promises as fs } from "fs";
import { logger } from "../lib/logger";

export interface VoiceInfo {
  id: string;
  name: string;
  gender: string;
  previewUrl: string | null;
  description: string | null;
}

const FREE_TIER_VOICES: VoiceInfo[] = [
  { id: "Xb7hH8MSUJpSbSDYk0k2", name: "Alice", gender: "Female", previewUrl: null, description: "Calm, professional female voice" },
  { id: "nPczCjzI2devNBz1zQrb", name: "Brian", gender: "Male", previewUrl: null, description: "Deep, authoritative male voice" },
  { id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel", gender: "Male", previewUrl: null, description: "Clear narrator-style male voice" },
  { id: "FGY2WhTYpPnrIDTdsKH5", name: "Laura", gender: "Female", previewUrl: null, description: "Warm, friendly female voice" },
  { id: "TX3LPaxmHKxFdv7VOQHJ", name: "Liam", gender: "Male", previewUrl: null, description: "Natural conversational male voice" },
  { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", gender: "Female", previewUrl: null, description: "Expressive storytelling female voice" },
  { id: "CwhRBWXzGAHq8TQ4Fs17", name: "Roger", gender: "Male", previewUrl: null, description: "Confident, bold male voice" },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah", gender: "Female", previewUrl: null, description: "Soft, warm female voice" },
  { id: "bIHbv24MWmeRgasZH58o", name: "Will", gender: "Male", previewUrl: null, description: "Energetic, upbeat male voice" },
  { id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", gender: "Female", previewUrl: null, description: "Bright, expressive female voice" },
  { id: "JBFqnCBsd6RMkjVDRZzb", name: "George", gender: "Male", previewUrl: null, description: "Rich, distinguished male voice" },
  { id: "SAz9YHcvj6GT2YYXdXww", name: "River", gender: "Neutral", previewUrl: null, description: "Smooth, neutral voice" },
];

export async function listVoices(): Promise<VoiceInfo[]> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    return FREE_TIER_VOICES;
  }

  try {
    const response = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": apiKey },
    });

    if (!response.ok) {
      logger.error({ status: response.status }, "ElevenLabs voices error");
      return FREE_TIER_VOICES;
    }

    const data = await response.json() as {
      voices: Array<{
        voice_id: string;
        name: string;
        labels?: { gender?: string };
        preview_url?: string;
        description?: string;
        category?: string;
      }>;
    };

    if (!data.voices?.length) return FREE_TIER_VOICES;

    return data.voices.slice(0, 20).map((v) => ({
      id: v.voice_id,
      name: v.name,
      gender: v.labels?.gender ?? "Unknown",
      previewUrl: v.preview_url ?? null,
      description: v.description ?? null,
    }));
  } catch (err) {
    logger.error({ err }, "Failed to fetch ElevenLabs voices");
    return FREE_TIER_VOICES;
  }
}

async function tryGenerateVoice(
  apiKey: string,
  voiceId: string,
  text: string,
  outputPath: string,
): Promise<boolean> {
  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          "Accept": "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_turbo_v2_5",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.2,
            use_speaker_boost: true,
          },
        }),
      },
    );

    if (!response.ok) {
      const errText = await response.text();
      logger.warn({ status: response.status, voiceId, err: errText }, "Voice attempt failed");
      return false;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(outputPath, buffer);
    logger.info({ voiceId }, "Voice generated successfully");
    return true;
  } catch (err) {
    logger.warn({ err, voiceId }, "Voice attempt threw error");
    return false;
  }
}

async function tryGeminiTts(text: string, outputPath: string): Promise<boolean> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return false;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
          },
        }),
      },
    );

    if (!res.ok) {
      const err = await res.text();
      logger.warn({ status: res.status, err: err.slice(0, 200) }, "Gemini TTS failed");
      return false;
    }

    const data = await res.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
    };
    const audioData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioData) return false;

    const pcmPath = outputPath.replace(/\.(mp3|wav|aac)$/i, ".pcm");
    const pcmBuffer = Buffer.from(audioData, "base64");
    await fs.writeFile(pcmPath, pcmBuffer);

    const { execFile } = await import("child_process");
    const { promisify } = await import("util");
    const execFileAsync = promisify(execFile);

    await execFileAsync("ffmpeg", [
      "-f", "s16le",
      "-ar", "24000",
      "-ac", "1",
      "-i", pcmPath,
      "-c:a", "libmp3lame",
      "-b:a", "128k",
      "-y",
      outputPath,
    ]);

    await fs.unlink(pcmPath).catch(() => {});
    logger.info("Gemini TTS voiceover generated successfully");
    return true;
  } catch (err) {
    logger.warn({ err }, "Gemini TTS threw error");
    return false;
  }
}

export async function generateVoiceover(
  script: string,
  voiceId: string,
  outputPath: string,
): Promise<string | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;

  if (apiKey) {
    const primaryId = voiceId || FREE_TIER_VOICES[0].id;
    const success = await tryGenerateVoice(apiKey, primaryId, script, outputPath);
    if (success) return outputPath;

    logger.warn({ voiceId: primaryId }, "Primary voice failed, trying free-tier fallbacks");

    for (const fallback of FREE_TIER_VOICES) {
      if (fallback.id === primaryId) continue;
      const ok = await tryGenerateVoice(apiKey, fallback.id, script, outputPath);
      if (ok) return outputPath;
    }

    logger.warn("All ElevenLabs voices failed, trying Gemini TTS");
  } else {
    logger.warn("ELEVENLABS_API_KEY not set, trying Gemini TTS");
  }

  const geminiOk = await tryGeminiTts(script, outputPath);
  if (geminiOk) return outputPath;

  logger.error("All TTS providers failed, generating video without voiceover");
  return null;
}
