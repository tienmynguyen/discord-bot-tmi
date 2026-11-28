/**
 * AI Provider sử dụng Kandes AI Studio (OpenAI-compatible)
 * Model mặc định: kimi-k3.1-pro
 */
const { request } = require("../utils/http");

const DEFAULT_BASE_URL = "https://apistudio.kandes.shop/v1";
const DEFAULT_MODEL = "kimi-k3.1-pro";
const DEFAULT_IMAGE_MODEL = "gemini-3.1-flash-image";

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

  const response = await request(`${baseUrl}/chat/completions`, {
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

async function generateImage(prompt, options = {}) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("AI_NOT_CONFIGURED");
  }

  const baseUrl = (process.env.KIMI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const model = options.model || process.env.IMAGE_MODEL || DEFAULT_IMAGE_MODEL;

  // 1. Thử endpoint chuẩn OpenAI /images/generations
  const imgRes = await request(`${baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      prompt,
      n: 1,
      size: options.size || "1024x1024",
    }),
  });

  if (imgRes.ok) {
    const data = await imgRes.json();
    const item = data?.data?.[0];
    if (item?.b64_json) {
      return { buffer: Buffer.from(item.b64_json, "base64"), filename: "draw.png" };
    }
    if (item?.url) {
      return { url: item.url };
    }
  }

  // 2. Fallback nếu gateway trả ảnh qua /chat/completions
  const chatRes = await request(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!chatRes.ok) {
    const errText = await chatRes.text().catch(() => "");
    throw new Error(`Image API lỗi (${chatRes.status}): ${errText}`);
  }

  const chatData = await chatRes.json();
  const content = chatData?.choices?.[0]?.message?.content;

  if (typeof content === "string") {
    const b64Match = content.match(/data:image\/[a-zA-Z+]+;base64,([A-Za-z0-9+/=]+)/);
    if (b64Match) {
      return { buffer: Buffer.from(b64Match[1], "base64"), filename: "draw.png" };
    }
    const urlMatch = content.match(/https?:\/\/[^\s)"']+/);
    if (urlMatch) {
      return { url: urlMatch[0] };
    }
  }

  throw new Error("Không nhận được dữ liệu ảnh từ API.");
}

module.exports = {
  isConfigured,
  generateChat,
  generateImage,
};
