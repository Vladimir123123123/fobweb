import type { Client, GuildMember } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { tellClan } from "../lib/clan-boards.js";
import { memberShowsFob } from "../lib/fob.js";
import { changeGame, readGame, type ClanEvent } from "../lib/records.js";

const DAY = 24 * 60 * 60_000;
const HOUR = 60 * 60_000;

function link(event: ClanEvent) {
  if (!config.eventsChannelId || !event.messageId) return "";
  return `https://discord.com/channels/${config.guildId}/${config.eventsChannelId}/${event.messageId}`;
}

function missing(members: Iterable<GuildMember>, event: ClanEvent) {
  const signed = new Set(event.signups);
  const ids: string[] = [];
  for (const member of members) {
    if (!memberShowsFob(member) || signed.has(member.id)) continue;
    ids.push(member.id);
  }
  return ids;
}

async function remind(client: Client, event: ClanEvent, ids: string[], lead: string) {
  const shown = ids.slice(0, 40);
  const rest = ids.length - shown.length;
  const who = shown.length ? shown.map((id) => `<@${id}>`).join(" ") : "Все с припиской [FOB] уже записались.";
  const more = rest > 0 ? `\nИ ещё ${rest}.` : "";
  const url = link(event);
  const text = [`${lead} **${event.title}** — ${event.when}.`, who + more, url ? `Запись: ${url}` : ""].filter(Boolean).join("\n");
  await tellClan(client, text, shown);
}

export const eventRemind: BotFunction = {
  id: "event-remind",
  what: "За 24 часа и за час до мероприятия пишет в чат клана тем, у кого есть [FOB] и кто ещё не записался.",
  everyMs: 60_000,
  delayMs: 30_000,
  async tick(client) {
    if (!config.clanChatChannelId) return;
    const data = await readGame();
    const now = Date.now();
    const due = Object.values(data.events).filter((event) => !event.closed && event.at > now);
    if (!due.length) return;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    if (!guild) return;
    if (guild.members.cache.size < guild.memberCount) await guild.members.fetch().catch(() => null);
    for (const event of due) {
      const day = !event.pingDay && now >= event.at - DAY && now < event.at - HOUR;
      const hour = !event.pingHour && now >= event.at - HOUR;
      if (!day && !hour) continue;
      const ids = missing(guild.members.cache.values(), event);
      if (day) {
        await remind(client, event, ids, "До мероприятия меньше суток.");
        await changeGame((draft) => {
          const row = draft.events[event.id];
          if (row) row.pingDay = true;
        });
      }
      if (hour) {
        await remind(client, event, ids, "До мероприятия меньше часа. Заходите, кто ещё не записался.");
        await changeGame((draft) => {
          const row = draft.events[event.id];
          if (row) row.pingHour = true;
        });
      }
    }
  },
};
