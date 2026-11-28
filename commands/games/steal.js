const { SEEDS, getLifeProfile, saveLifeProfile } = require("../../games/lifeStore");
const { getBalance, addBalance, trackStat } = require("../../economy/db");

const COOLDOWN_MS = 3 * 60 * 1000; // 3 phút
const cooldowns = new Map();

module.exports = {
  name: "trom",
  aliases: ["steal"],
  category: "games",
  run: async (client, message, args) => {
    const uid = message.author.id;
    const target = message.mentions.users.first();

    if (!target || target.bot || target.id === uid) {
      return message.reply("❌ Hãy tag một người chơi hợp lệ để đi hái trộm! VD: `mitrom @user`");
    }

    const now = Date.now();
    const last = cooldowns.get(uid) || 0;
    if (now - last < COOLDOWN_MS) {
      const wait = Math.ceil((COOLDOWN_MS - (now - last)) / 1000);
      return message.reply(`⏳ Bạn vừa đi ăn trộm xong, đợi **${wait}s** nữa nhé!`);
    }

    const targetProf = await getLifeProfile(target.id);
    const ripeIdx = targetProf.plots.findIndex((p) => p && now >= p.readyAt);

    if (ripeIdx === -1) {
      return message.reply(`👀 Vườn nhà **${target.username}** hiện chưa có cây nào chín để trộm!`);
    }

    cooldowns.set(uid, now);
    const success = Math.random() < 0.6;

    if (success) {
      const stolen = targetProf.plots[ripeIdx];
      const seed = SEEDS[stolen.seedId];
      const gain = Math.floor((seed?.sell || 40) * 0.7);

      targetProf.plots[ripeIdx] = null;
      await saveLifeProfile(targetProf);
      const newBal = await addBalance(uid, gain);
      await trackStat(uid, "steals", 1);

      return message.reply(
        `🥷 Trót lọt! Bạn đã hái trộm **${seed?.name || "nông sản"}** của <@${target.id}> và bán được **+${gain} xu** (Số dư: **${newBal} xu**)!`
      );
    }

    const bal = await getBalance(uid);
    const fine = Math.min(bal, 50);
    if (fine > 0) {
      await addBalance(uid, -fine);
      await addBalance(target.id, fine);
    }
    return message.reply(
      `🚨 **BỊ BẮT TẠI TRẬN!** Chó nhà <@${target.id}> sủa ầm lên — bạn phải bồi thường **${fine} xu** cho chủ vườn!`
    );
  },
};

