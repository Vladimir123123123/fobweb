import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { changeGame, readGame } from "../lib/records.js";
import { readSteam } from "../lib/steam-profile.js";
import { ticketButtons, ticketText } from "../lib/verify-view.js";

const attempt = /steamcommunity\.com|\b765\d{14}\b/i;

export const verifyMessage: BotFunction = {
  id: "verify-message",
  what: "Читает в тикете верификации SteamID64 или ссылку на профиль Steam.",
  start(client) {
    client.on("messageCreate", async (message) => {
      if (message.author.bot || message.guild?.id !== config.guildId) return;
      if (!attempt.test(message.content)) return;
      const profile = await readSteam(message.content);
      let saved = false;
      let missing = false;
      await changeGame((data) => {
        const ticket = data.tickets[message.channelId];
        if (!ticket) return;
        if (!profile) {
          if (message.author.id === ticket.discordId) missing = true;
          return;
        }
        if (ticket.steamId === profile.steamId) return;
        ticket.steamId = profile.steamId;
        ticket.persona = profile.name || ticket.persona;
        saved = true;
      });
      if (!saved && !missing) return;
      if (!profile) {
        await message.reply("Не вижу Steam. Нужны 17 цифр SteamID64 или ссылка steamcommunity.com.").catch(() => undefined);
        return;
      }
      const channel = message.channel;
      if (channel.isTextBased() && !channel.isDMBased()) {
        const fresh = await readGame();
        const ticket = fresh.tickets[message.channelId];
        if (ticket?.messageId) {
          const posted = await channel.messages.fetch(ticket.messageId).catch(() => null);
          if (posted) await posted.edit({ content: ticketText(ticket), components: [ticketButtons(ticket.seed)] }).catch(() => undefined);
        }
      }
      const label = profile.name ? `${profile.name} · \`${profile.steamId}\`` : `\`${profile.steamId}\``;
      await message.reply(`Принял Steam ${label}. Персонал подтвердит, и в личку придёт привязка.`).catch(() => undefined);
    });
  },
};
