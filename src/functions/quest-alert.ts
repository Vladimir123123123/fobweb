import type { TextChannel } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";
import { profileUrl, sleep } from "../util.js";

type Alert = { id: number; steamId: string; title: string; name: string };

let channelWarned = false;

async function mentionFor(steamId: string) {
  const { status, data } = await site<{ user?: { discord_id?: string; discordId?: string } }>(
    "GET",
    `/api/bot/player/${steamId}`,
  );
  if (status >= 400 || !data?.user) return "";
  const discordId = String(data.user.discord_id || data.user.discordId || "");
  return /^\d{5,32}$/.test(discordId) ? `<@${discordId}>` : "";
}

export const questAlert: BotFunction = {
  id: "quest-alert",
  what: "Пишет в канал, что квест выполнен и награду можно забрать на сайте.",
  everyMs: 30_000,
  delayMs: 8_000,
  async tick(client) {
    if (!config.questChannelId) {
      if (!channelWarned) {
        channelWarned = true;
        console.error("[quests] в .env не задано QUEST_CHANNEL_ID, готовые квесты не пишу в канал");
      }
      return;
    }
    const { status, data } = await site<{ alerts?: Alert[] }>("GET", "/api/bot/quest-alerts");
    if (rejected("quests", status) || status >= 400) return;
    const alerts = data?.alerts ?? [];
    if (!alerts.length) return;
    const guild = await client.guilds.fetch(config.guildId);
    const channel = await guild.channels.fetch(config.questChannelId).catch(() => null);
    if (!channel || !channel.isTextBased() || channel.isDMBased()) return;
    const posted: number[] = [];
    for (const alert of alerts) {
      const mention = await mentionFor(alert.steamId);
      const link = profileUrl(config.siteOrigin, alert.steamId);
      const content = `${mention ? `${mention}, ` : ""}**${alert.name}** закрыл квест «${alert.title}». Награда ждёт на сайте: ${link}`;
      try {
        await (channel as TextChannel).send({ content: content.slice(0, 1800) });
        posted.push(alert.id);
      } catch (error) {
        console.error(`[quests] ${error instanceof Error ? error.message : error}`);
      }
      await sleep(300);
    }
    if (posted.length) await site("POST", "/api/bot/quest-alerts/ack", { ids: posted });
  },
};
