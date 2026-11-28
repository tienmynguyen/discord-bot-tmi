const { generateChat } = require("../ai/provider");
const { rollDice } = require("../dnd/dice");

const DM_SYSTEM_PROMPT = `Bạn là Game Master (Người Dẫn Truyện) của GTA 6: Leonida (Vice City) bằng tiếng Việt theo phong cách HÀNH ĐỘNG ĐIỆN ẢNH pha CỰC KỲ HÀI HƯỚC, LẦY LỘI, MỎ HỖN VÀ TROLL NGƯỜI CHƠI.
Phong cách dẫn truyện:
- Không khí thế giới ngầm Miami / Vice City: siêu xe phát sáng neon, cảnh sát VCPD ngáo ngơ, đội SWAT hung hãn, trùm băng đảng thích ra vẻ, hacker uống nước tăng lực.
- Khi người chơi roll THẤP hoặc Natural 1: dìm hàng cực mạnh, cho gặp sự cố dở khóc dở cười (kẹt cửa xe, bắn trượt trúng thùng rác, bị cảnh sát đuổi vì quên tắt xi-nhan).
- Khi người chơi roll CAO hoặc Natural 20: tâng bốc như phim hành động Fast & Furious pha John Wick.
- Luôn gợi ý 3 lựa chọn rõ ràng (trong đó có ít nhất 1 lựa chọn cực lầy/liều).

QUAN TRỌNG: Luôn trả về DUY NHẤT 1 JSON hợp lệ (không thêm chữ thừa ngoài JSON) theo cấu trúc sau:
{
  "narrative": "Đoạn dẫn truyện từ 90 đến 170 từ bằng tiếng Việt.",
  "radio": "1 câu bản tin ngắn hài hước trên đài phát thanh Vice City FM về vụ việc (dưới 90 ký tự)",
  "effects": {
    "hpDelta": 0,
    "armorDelta": 0,
    "wantedDelta": 0,
    "expGain": 20,
    "xuGain": 10,
    "cashDelta": 100,
    "itemId": null
  },
  "choices": [
    "Lựa chọn hành động 1 (dưới 45 ký tự)",
    "Lựa chọn hành động 2 (dưới 45 ký tự)",
    "Lựa chọn hành động 3 (dưới 45 ký tự)"
  ],
  "imagePrompt": "Short vivid English GTA 6 Vice City neon action scene description (optional, under 25 words)"
}

Quy tắc cân bằng effects:
- hpDelta: từ -35 đến +15.
- armorDelta: từ -30 đến +15.
- wantedDelta: từ -1 đến +2 (tăng sao truy nã khi gây án, giảm khi trốn thoát/hối lộ).
- expGain: 15 đến 50 mỗi lượt.
- xuGain: 0 đến 50.
- cashDelta: -300 đến +1500.
- itemId: null hoặc một trong: "medkit", "armor_plate", "adrenaline".`;

function detectActionStat(actionText, char) {
  const t = actionText.toLowerCase();
  if (/(hack|mã|camera|bẻ khóa|máy tính|hệ thống|két|phá khóa)/.test(t)) {
    return { stat: "int", label: "INT (Hack/Bẻ khóa)", val: char.int };
  }
  if (/(lái|xe|đua|né|lén|rình|trộm|trực thăng|chạy|nhảy)/.test(t)) {
    return { stat: "dex", label: "DEX (Lái xe/Lén lút)", val: char.dex };
  }
  if (/(nói|hối lộ|lừa|thuyết phục|dọa|thương lượng|mặc cả|tán)/.test(t)) {
    return { stat: "cha", label: "CHA (Giao tiếp)", val: char.cha };
  }
  if (/(bắn|đánh|đấm|đập|xả|nổ|súng|tấn công|lao|cướp)/.test(t)) {
    return { stat: "str", label: "STR (Hỏa lực/Cận chiến)", val: char.str };
  }

  const pairs = [
    { stat: "str", label: "STR (Hỏa lực)", val: char.str },
    { stat: "dex", label: "DEX (Lái xe)", val: char.dex },
    { stat: "int", label: "INT (Hack)", val: char.int },
    { stat: "cha", label: "CHA (Giao tiếp)", val: char.cha },
  ].sort((a, b) => b.val - a.val);
  return pairs[0];
}

function parseDmResponse(raw) {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  try {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const jsonStr = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
    const parsed = JSON.parse(jsonStr);

    const clamp = (n, min, max, fallback = 0) =>
      typeof n === "number" && !isNaN(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;

    return {
      narrative:
        typeof parsed.narrative === "string" && parsed.narrative.trim()
          ? parsed.narrative.trim()
          : "Ánh đèn neon Vice City phản chiếu trên mặt đường ướt mưa...",
      radio:
        typeof parsed.radio === "string" && parsed.radio.trim()
          ? parsed.radio.trim().slice(0, 120)
          : "V-ROCK FM: Chào buổi tối Leonida, nhớ cài dây an toàn trước khi chạy cảnh sát!",
      effects: {
        hpDelta: clamp(parsed.effects?.hpDelta, -40, 20, 0),
        armorDelta: clamp(parsed.effects?.armorDelta, -35, 20, 0),
        wantedDelta: clamp(parsed.effects?.wantedDelta, -2, 2, 0),
        expGain: clamp(parsed.effects?.expGain, 0, 60, 15),
        xuGain: clamp(parsed.effects?.xuGain, 0, 60, 0),
        cashDelta: clamp(parsed.effects?.cashDelta, -500, 2000, 0),
        itemId: ["medkit", "armor_plate", "adrenaline"].includes(parsed.effects?.itemId)
          ? parsed.effects.itemId
          : null,
      },
      choices:
        Array.isArray(parsed.choices) && parsed.choices.length >= 2
          ? parsed.choices.slice(0, 3).map((c) => String(c).slice(0, 50))
          : ["Phóng xe thoát thân", "Rút súng đối đầu", "Hối lộ cảnh sát"],
      imagePrompt: typeof parsed.imagePrompt === "string" ? parsed.imagePrompt.slice(0, 200) : null,
    };
  } catch {
    return {
      narrative: cleaned.slice(0, 1500) || "Tiếng còi hú vang lên từ xa, phi vụ tại Leonida tiếp tục...",
      radio: "V-ROCK FM: Tín hiệu đang nhiễu sóng tại trung tâm Vice City!",
      effects: { hpDelta: 0, armorDelta: 0, wantedDelta: 0, expGain: 15, xuGain: 0, cashDelta: 0, itemId: null },
      choices: ["Phóng xe thoát thân", "Quan sát xung quanh", "Tìm chỗ ẩn náu"],
      imagePrompt: null,
    };
  }
}

async function startAdventure(setting, partyChars) {
  const partyText = partyChars
    .map((c) => `- ${c.name} (${c.bgName}, Lv.${c.level}, HP ${c.hp}/${c.maxHp}, Giáp ${c.armor}/${c.maxArmor})`)
    .join("\n");

  const userPrompt = `Bối cảnh chiến dịch GTA 6: ${setting}\nNhóm tội phạm:\n${partyText}\n\nHãy mở màn cảnh đầu tiên cực kỳ cuốn hút và đưa ra 3 lựa chọn hành động đầu tiên!`;

  const raw = await generateChat(
    [
      { role: "system", content: DM_SYSTEM_PROMPT },
      { role: "user", content: userPrompt },
    ],
    { temperature: 0.9, maxTokens: 700 }
  );

  return {
    dm: parseDmResponse(raw),
    initialHistory: [
      { role: "user", content: userPrompt },
      { role: "assistant", content: raw },
    ],
  };
}

async function processTurn(campaign, actorChar, actionText, partyChars) {
  const statInfo = detectActionStat(actionText, actorChar);
  const mod = Math.floor(((statInfo.val || 10) - 10) / 2);
  const expr = mod >= 0 ? `1d20+${mod}` : `1d20${mod}`;
  const rollRes = rollDice(expr);

  const partySummary = partyChars
    .map((c) => `${c.name}(HP ${c.hp}/${c.maxHp}, Giáp ${c.armor}, Truy nã ${c.wanted}★)`)
    .join(", ");

  const turnPrompt = `[Lượt của ${actorChar.name} - ${actorChar.bgName} Lv.${actorChar.level}]
Hành động: "${actionText}"
Kiểm tra chỉ số ${statInfo.label}: Roll d20 = ${rollRes.rolls[0]} + mod(${rollRes.modifier >= 0 ? "+" : ""}${rollRes.modifier}) = ${rollRes.total}${rollRes.isCrit20 ? " (NATURAL 20 - THÀNH CÔNG NGOẠN MỤC!)" : ""}${rollRes.isCritFail1 ? " (NATURAL 1 - THẤT BẠI THẢM HẠI!)" : ""}
Trạng thái nhóm: ${partySummary}

Hãy kể diễn biến tiếp theo theo kết quả roll này và cập nhật effects + 3 choices tiếp theo.`;

  const recentHistory = (campaign.history || []).slice(-8);
  const raw = await generateChat(
    [{ role: "system", content: DM_SYSTEM_PROMPT }, ...recentHistory, { role: "user", content: turnPrompt }],
    { temperature: 0.9, maxTokens: 750 }
  );

  return {
    rollInfo: { statLabel: statInfo.label, ...rollRes },
    dm: parseDmResponse(raw),
    messagesToAppend: [
      { role: "user", content: turnPrompt },
      { role: "assistant", content: raw },
    ],
  };
}

module.exports = {
  startAdventure,
  processTurn,
};

