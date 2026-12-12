import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";
import { report, wearsServerTag } from "../util.js";

export const pointsTag: BotFunction = {
  id: "points-tag",
  what: "Раз в московский день +30 очков тем, у кого надет тег сервера FOB.",
  everyMs: 30 * 60_000,
  delayMs: 20_000,
  async tick(client) {
    const guild = await client.guilds.fetch(config.guildId);
    let roster;
    try {
      roster = await guild.members.fetch();
    } catch (error) {
      report("tag", error);
      return;
    }
    const discordIds = [...roster.values()]
      .filter((member) => !member.user.bot && wearsServerTag(member.user, guild.id))
      .map((member) => member.id);
    for (let index = 0; index < discordIds.length; index += 400) {
      const slice = discordIds.slice(index, index + 400);
      if (!slice.length) continue;
      const { status } = await site("POST", "/api/bot/server-tag", { discordIds: slice });
      if (rejected("tag", status)) return;
      if (status >= 400) report("tag", `сайт ответил ${status}`);
    }
  },
};
