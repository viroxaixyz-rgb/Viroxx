import { logger } from "../lib/logger";

const KIE_API_BASE = "https://api.kie.ai";
const KIE_UPLOAD_BASE = "https://kieai.redpandaai.co";

function getApiKey(): string {
  const key = process.env.KIE_AI_API_KEY;
  if (!key) throw new Error("KIE_AI_API_KEY not configured");
  return key;
}

interface TaskResult {
  taskId: string;
  state: string;
  resultJson?: string;
  failMsg?: string;
}

export async function createTask(model: string, input: Record<string, unknown>): Promise<string> {
  const res = await fetch(`${KIE_API_BASE}/api/v1/jobs/createTask`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, input }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`kie.ai createTask failed (${res.status}): ${text}`);
  }

  const data = await res.json() as { code: number; msg: string; data?: { taskId?: string } };
  const taskId = data.data?.taskId;
  if (!taskId) throw new Error(`kie.ai createTask returned no taskId: ${JSON.stringify(data)}`);
  return taskId;
}

export async function pollTask(
  taskId: string,
  { intervalMs = 3000, timeoutMs = 300_000 } = {},
): Promise<TaskResult> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, intervalMs));

    const res = await fetch(
      `${KIE_API_BASE}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`,
      { headers: { Authorization: `Bearer ${getApiKey()}` } },
    );

    if (!res.ok) {
      logger.warn({ taskId, status: res.status }, "kie.ai pollTask non-ok, retrying");
      continue;
    }

    const data = await res.json() as { code: number; data?: TaskResult };
    const task = data.data;
    if (!task) continue;

    logger.info({ taskId, state: task.state }, "kie.ai task poll");

    if (task.state === "success") return task;
    if (task.state === "failed" || task.state === "error") {
      throw new Error(`kie.ai task failed: ${task.failMsg || "unknown error"}`);
    }
  }

  throw new Error(`kie.ai task ${taskId} timed out after ${timeoutMs}ms`);
}

export async function runTask(
  model: string,
  input: Record<string, unknown>,
  opts?: { intervalMs?: number; timeoutMs?: number },
): Promise<TaskResult> {
  const taskId = await createTask(model, input);
  logger.info({ model, taskId }, "kie.ai task created");
  return pollTask(taskId, opts);
}

export function parseResultUrls(resultJson: string | undefined): string[] {
  if (!resultJson) return [];
  try {
    const parsed = JSON.parse(resultJson) as { resultUrls?: string[] };
    return parsed.resultUrls ?? [];
  } catch {
    return [];
  }
}

export async function uploadFileToKie(
  buffer: Buffer,
  filename: string,
  mimeType: string,
): Promise<string> {
  const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
  const form = new FormData();
  form.append("file", blob, filename);
  form.append("uploadPath", "ai-studio/uploads");
  form.append("fileName", filename);

  const res = await fetch(`${KIE_UPLOAD_BASE}/api/file-stream-upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getApiKey()}` },
    body: form,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`kie.ai file upload failed (${res.status}): ${text}`);
  }

  const data = await res.json() as { success: boolean; data?: { downloadUrl?: string } };
  const downloadUrl = data.data?.downloadUrl;
  if (!downloadUrl) throw new Error(`kie.ai file upload returned no downloadUrl: ${JSON.stringify(data)}`);
  return downloadUrl;
}

export async function chatCompletion(
  messages: Array<{ role: string; content: string }>,
  systemPrompt?: string,
): Promise<string> {
  const payload: {
    messages: Array<{ role: string; content: string }>;
    stream: boolean;
    max_tokens?: number;
  } = {
    messages: systemPrompt
      ? [{ role: "system", content: systemPrompt }, ...messages]
      : messages,
    stream: false,
    max_tokens: 1024,
  };

  const res = await fetch(`${KIE_API_BASE}/claude-sonnet-4-5/v1/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`kie.ai chat failed (${res.status}): ${text}`);
  }

  const data = await res.json() as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? "I couldn't generate a response.";
}
