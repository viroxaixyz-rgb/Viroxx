import { logger } from "../lib/logger";

const SYSTEM_PROMPT =
  "You are Rari, an expert AI assistant for Virox AI, a video production platform. Your name is Rari. Help with scriptwriting, video production advice, storytelling, creative direction, and content strategy. Be concise, practical, and creative.";

async function geminiChat(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string,
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig: { maxOutputTokens: 8192 },
  };

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini chat failed (${res.status}): ${text}`);
  }

  const data = await res.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) throw new Error("Gemini returned empty content");
  return content;
}

async function openAiChat(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string,
): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not set");

  const payload = {
    model: "gpt-4o-mini",
    messages: [{ role: "system", content: systemPrompt }, ...messages],
    max_tokens: 1024,
  };

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI chat failed (${res.status}): ${text}`);
  }

  const data = await res.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("OpenAI returned empty content");
  return content;
}

export async function chat(
  messages: Array<{ role: string; content: string }>,
): Promise<{ message: string; model: string }> {
  const recentMessages = messages.slice(-20);

  try {
    const message = await geminiChat(recentMessages, SYSTEM_PROMPT);
    return { message, model: "gemini-2.5-flash" };
  } catch (err) {
    logger.warn({ err }, "Gemini chat failed");
  }

  throw new Error("Rari is not available right now. Please check your API key configuration.");
}
