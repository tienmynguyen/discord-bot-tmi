const path = require("path");
const { EmbedBuilder, AttachmentBuilder } = require("discord.js");

module.exports = {
    name: "sadboi",
    category: "fun",
    aliases: ["img"],
    run: async (client, message, args) => {
        try {
            const filePath = path.join(__dirname, "an-removebg-preview.png");
            const attachment = new AttachmentBuilder(filePath, { name: "sadboi.png" });

            const embed = new EmbedBuilder()
                .setColor("#2b2d31")
                .setImage("attachment://sadboi.png")
                .setTitle("Hình ảnh hiển thị cho sadboi")
                .setDescription("sad boi dưới cơn mưa tháng 8");

            await message.channel.send({ embeds: [embed], files: [attachment] });
        } catch (e) {
            console.error("Img error:", e);
            await message.channel.send("bot đã nhấn nút tự huỷ");
        }
    },
};