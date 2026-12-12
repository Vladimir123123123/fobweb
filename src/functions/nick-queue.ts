import { DiscordAPIError, type Guild } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";
import { changeState } from "../state.js";
import { sleep, squadNick } from "../util.js";

type NickJob = { id: number; discordId: string; steamId: string; tag: string; persona: string };

async function applyNick(guild: Guild, discordId: string, nick: string | null) {
  const member = await guild.members.fetch(discordId).catch(() => null);
  if (!member) return "later" as const;
  if (member.id === guild.ownerId) return "skip" as const;
  if ((member.nickname ?? "") === (nick ?? "")) return "ok" as const;
  try {
    await member.setNickname(nick, "Ник сквада FOB");
    return "ok" as const;
  } catch (error) {
    if (error instanceof DiscordAPIError && (error.code === 50013 || error.code === 50001)) return "skip" as const;
    console.error(`[nicks] ${discordId}: ${error instanceof Error ? error.message : error}`);
    return "wait" as const;
  }
}

export const nickQueue: BotFunction = {
  id: "nick-queue",
  what: "Ник сквада с сайта: [TAG] имя. Пустой тег снимает префикс.",
  everyMs: 25_000,
  delayMs: 4_000,
  async tick(client) {
    const { status, data } = await site<{ jobs?: NickJob[] }>("GET", "/api/bot/nick-jobs");
    if (rejected("nicks", status) || status >= 400 || !data?.jobs?.length) return;
    const guild = await client.guilds.fetch(config.guildId);
    for (const job of data.jobs) {
      const nick = squadNick(job.tag, job.persona) || null;
      const applied = await applyNick(guild, job.discordId, nick);
      if (applied === "later") {
        await changeState((state) => {
          state.nicks[job.discordId] = nick;
        });
      }
      if (applied !== "wait") await site("POST", "/api/bot/nick-jobs/ack", { id: job.id });
      await sleep(300);
    }
  },
};
