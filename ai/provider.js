/**
 * AI Provider sử dụng Kandes AI Studio (OpenAI-compatible)
 * Model mặc định: kimi-k3.1-pro
 */

const DEFAULT_BASE_URL = "https://apistudio.kandes.shop/v1";
const DEFAULT_MODEL = "kimi-k3.1-pro";

function getApiKey() {
  return process.env.KIMI_API_KEY || process.env.API_KEY || "";
}

function isConfigured() {
  return Boolean(getApiKey());
}

async function generateChat(messages, options = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("AI_NOT_CONFIGURED");
  }

  const baseUrl = (process.env.KIMI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = options.model || process.env.KIMI_MODEL || DEFAULT_MODEL;

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.85,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Kimi API lỗi (${response.status}): ${errText}`);
  }

  const data = await response.json();
  return data?.choices?.[0]?.message?.content?.trim() || "";
}

async function generateImage() {
  throw new Error("IMAGE_NOT_SUPPORTED");
}

module.exports = {
  isConfigured,
  generateChat,
  generateImage,
};
