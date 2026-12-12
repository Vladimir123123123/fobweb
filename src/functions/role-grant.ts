import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { addRole, needRole, untilFrom } from "../lib/role.js";
import { rejected, site } from "../site.js";
import { changeState } from "../state.js";
import { sleep } from "../util.js";

type Grant = { id: number; discordId: string; kind: string; days: number; until: string };

export const roleGrant: BotFunction = {
  id: "role-grant",
  what: "Покупка на сайте: клановый слот или ветеран получают роль.",
  everyMs: 60_000,
  delayMs: 10_000,
  async tick(client) {
    const { status, data } = await site<{ grants?: Grant[] }>("GET", "/api/bot/shop-grants");
    if (rejected("grants", status) || status >= 400) return;
    const guild = await client.guilds.fetch(config.guildId);
    for (const grant of data?.grants ?? []) {
      const clan = grant.kind === "clanvip";
      const roleId = clan ? config.roleClanVip : config.roleVeteran;
      if (needRole(clan ? "ROLE_CLAN_VIP" : "ROLE_VETERAN", roleId)) continue;
      await changeState((state) => {
        (clan ? state.clanUntil : state.veteranUntil)[grant.discordId] = untilFrom(grant.until, grant.days);
      });
      const member = await guild.members.fetch(grant.discordId).catch(() => null);
      if (member && !(await addRole(member, roleId))) continue;
      await site("POST", "/api/bot/shop-grants/ack", { id: grant.id });
      await sleep(250);
    }
  },
};
