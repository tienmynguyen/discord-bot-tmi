const { generateChat } = require("../ai/provider");
const { RACES, CLASSES } = require("./data");
const { rollDice } = require("./dice");

const DM_SYSTEM_PROMPT = `Bạn là Dungeon Master (Người Dẫn Truyện) bậc thầy của Dungeons & Dragons bằng tiếng Việt.
Phong cách dẫn truyện:
- Lôi cuốn, giàu hình ảnh như tiểu thuyết kỳ ảo (miêu tả ánh sáng, âm thanh, bầu không khí, cảm xúc nhân vật, lời thoại NPC sống động).
- Có nhịp điệu kịch tính, bất ngờ, thỉnh thoảng pha chút hài hước duyên dáng nhưng vẫn giữ chất phiêu lưu sử thi.
- Dễ hiểu cho người mới: không dùng thuật ngữ rườm rà khó hiểu, luôn gợi ý 3 hướng đi rõ ràng, hấp dẫn.

QUAN TRỌNG: Luôn trả về DUY NHẤT 1 JSON hợp lệ (không thêm chữ thừa ngoài JSON) theo cấu trúc sau:
{
  "narrative": "Đoạn dẫn truyện từ 90 đến 180 từ bằng tiếng Việt giàu cảm xúc.",
  "effects": {
    "hpDelta": 0,
    "mpDelta": 0,
    "expGain": 20,
    "xuGain": 10,
    "itemId": null
  },
  "choices": [
    "Lựa chọn hành động 1 (ngắn gọn dưới 45 ký tự)",
    "Lựa chọn hành động 2 (ngắn gọn dưới 45 ký tự)",
    "Lựa chọn hành động 3 (ngắn gọn dưới 45 ký tự)"
  ],
  "imagePrompt": "Short vivid English scene description for fantasy illustration (optional, under 25 words)"
}

Quy tắc cân bằng effects:
- hpDelta: từ -35 đến +15 (âm khi dính bẫy/trúng đòn lúc roll thấp, dương khi nghỉ ngơi/được chữa).
- mpDelta: từ -15 đến +10 (âm nếu dùng phép).
- expGain: 10 đến 45 mỗi lượt (cao hơn nếu vượt ải/hạ quái/roll 20).
- xuGain: 0 đến 50 (khi nhặt kho báu, thắng trận hoặc được thưởng).
- itemId: null hoặc một trong: "hp_small", "hp_large", "mp_potion".`;

function detectActionStat(actionText, char) {
  const t = actionText.toLowerCase();
  if (/(phép|ma thuật|niệm|giải mã|đọc|cổ ngữ|bùa|triệu hồi|soi)/.test(t)) {
    return { stat: "int", label: "INT (Trí tuệ)", val: char.int };
  }
  if (/(né|lén|rình|mở khóa|bẫy|trộm|bắn|cung|nhảy|chạy)/.test(t)) {
    return { stat: "dex", label: "DEX (Nhanh nhẹn)", val: char.dex };
  }
  if (/(nói|thuyết phục|hỏi|dọa|thương lượng|mặc cả|hát|quyến rũ|cầu nguyện)/.test(t)) {
    return { stat: "cha", label: "CHA (Thuyết phục)", val: char.cha };
  }
  if (/(chém|đánh|đấm|phá|đạp|khiên|tấn công|lao vào|xông|đẩy)/.test(t)) {
    return { stat: "str", label: "STR (Sức mạnh)", val: char.str };
  }

  // Mặc định theo chỉ số cao nhất của nhân vật
  const pairs = [
    { stat: "str", label: "STR (Sức mạnh)", val: char.str },
    { stat: "dex", label: "DEX (Nhanh nhẹn)", val: char.dex },
    { stat: "int", label: "INT (Trí tuệ)", val: char.int },
    { stat: "cha", label: "CHA (Thuyết phục)", val: char.cha },
  ].sort((a, b) => b.val - a.val);

  return pairs[0];
}

function parseDmResponse(raw) {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const jsonStr = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
    const parsed = JSON.parse(jsonStr);

    const clamp = (n, min, max, fallback = 0) =>
      typeof n === "number" && !isNaN(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;

    return {
      narrative: typeof parsed.narrative === "string" && parsed.narrative.trim()
        ? parsed.narrative.trim()
        : "Ánh đuốc chập chờn soi sáng con đường phía trước...",
      effects: {
        hpDelta: clamp(parsed.effects?.hpDelta, -40, 20, 0),
        mpDelta: clamp(parsed.effects?.mpDelta, -20, 15, 0),
        expGain: clamp(parsed.effects?.expGain, 0, 60, 15),
        xuGain: clamp(parsed.effects?.xuGain, 0, 80, 0),
        itemId: ["hp_small", "hp_large", "mp_potion"].includes(parsed.effects?.itemId)
          ? parsed.effects.itemId
          : null,
      },
      choices: Array.isArray(parsed.choices) && parsed.choices.length >= 2
        ? parsed.choices.slice(0, 3).map((c) => String(c).slice(0, 50))
        : ["Tiến lên thăm dò", "Quan sát xung quanh", "Tìm chỗ nghỉ ngơi"],
      imagePrompt: typeof parsed.imagePrompt === "string" ? parsed.imagePrompt.slice(0, 200) : null,
    };
  } catch {
    return {
      narrative: cleaned.slice(0, 1500) || "Bóng tối bao trùm, nhưng cuộc phiêu lưu vẫn tiếp tục...",
      effects: { hpDelta: 0, mpDelta: 0, expGain: 15, xuGain: 0, itemId: null },
      choices: ["Tiến lên thăm dò", "Quan sát xung quanh", "Nói chuyện với NPC gần nhất"],
      imagePrompt: null,
    };
  }
}

function formatPartySummary(partyChars) {
  return partyChars
    .map((c) => {
      const race = RACES[c.raceId]?.name || c.raceId;
      const cls = CLASSES[c.classId]?.name || c.classId;
      return `${c.name} (${race} - ${cls}, Lv.${c.level}, HP ${c.hp}/${c.maxHp}, MP ${c.mp}/${c.maxMp})`;
    })
    .join(" | ");
}

async function startAdventure(setting, partyChars) {
  const messages = [
    { role: "system", content: DM_SYSTEM_PROMPT },
    {
      role: "user",
      content:
        `Bắt đầu chiến dịch mới với bối cảnh: "${setting}".\n` +
        `Đội hình người chơi: ${formatPartySummary(partyChars)}.\n` +
        `Hãy mở màn thật cuốn hút, giới thiệu khung cảnh, một tình huống hoặc nhân vật bí ẩn ngay trước mắt và 3 lựa chọn hành động đầu tiên. (Lượt mở đầu đặt hpDelta: 0, expGain: 0, xuGain: 0).`,
    },
  ];

  const raw = await generateChat(messages, { temperature: 0.9 });
  const parsed = parseDmResponse(raw);
  return {
    dm: parsed,
    messagesToAppend: [
      { role: "user", content: `Khởi đầu tại: ${setting}` },
      { role: "assistant", content: parsed.narrative },
    ],
  };
}

async function processTurn(campaign, actorChar, actionText, partyChars) {
  const statInfo = detectActionStat(actionText, actorChar);
  const dice = rollDice("1d20");
  const total = dice.total + statInfo.val;

  let rollQuality = "Bình thường";
  if (dice.isCrit20) rollQuality = "CHÍ MẠNG (Natural 20 - Thành công rực rỡ!)";
  else if (dice.isCritFail1) rollQuality = "THẢM HẠI (Natural 1 - Gặp rắc rối lớn!)";
  else if (total >= 16) rollQuality = "Thành công xuất sắc";
  else if (total >= 11) rollQuality = "Thành công";
  else rollQuality = "Thất bại";

  const rollSummary = `🎲 **${actorChar.name}** tung **1d20 (${dice.rolls[0]}) + ${statInfo.label} (${statInfo.val}) = ${total}** → **${rollQuality}**`;

  const history = (campaign.history || []).slice(-10);
  const messages = [
    { role: "system", content: DM_SYSTEM_PROMPT },
    ...history,
    {
      role: "user",
      content:
        `Tình trạng party: ${formatPartySummary(partyChars)}.\n` +
        `Người chơi "${actorChar.name}" hành động: "${actionText}".\n` +
        `Kết quả tung xúc xắc: 1d20=${dice.rolls[0]} + ${statInfo.stat.toUpperCase()}(${statInfo.val}) = ${total} (${rollQuality}).\n` +
        `Hãy dẫn tiếp câu chuyện thật hấp dẫn dựa trên kết quả xúc xắc trên, cập nhật effects hợp lý và đưa ra 3 lựa chọn tiếp theo.`,
    },
  ];

  const raw = await generateChat(messages, { temperature: 0.9 });
  const parsed = parseDmResponse(raw);

  return {
    dm: parsed,
    rollSummary,
    dice,
    total,
    statInfo,
    messagesToAppend: [
      { role: "user", content: `${actorChar.name}: ${actionText} (Roll ${total} - ${rollQuality})` },
      { role: "assistant", content: parsed.narrative },
    ],
  };
}

module.exports = {
  startAdventure,
  processTurn,
};
