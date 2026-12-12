import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { needRole } from "../lib/role.js";
import { rejected, site } from "../site.js";
import { changeState } from "../state.js";
import { sleep } from "../util.js";

type Revoke = { id: number; discordId: string; until: string };

export const roleRevoke: BotFunction = {
  id: "role-revoke",
  what: "Слот клана кончился: бот снимает клановую роль.",
  everyMs: 60_000,
  delayMs: 12_000,
  async tick(client) {
    if (needRole("ROLE_CLAN_VIP", config.roleClanVip)) return;
    const { status, data } = await site<{ revokes?: Revoke[] }>("GET", "/api/bot/shop-revokes");
    if (rejected("revokes", status) || status >= 400) return;
    const guild = await client.guilds.fetch(config.guildId);
    for (const row of data?.revokes ?? []) {
      await changeState((state) => {
        delete state.clanUntil[row.discordId];
      });
      const member = await guild.members.fetch(row.discordId).catch(() => null);
      if (member) await member.roles.remove(config.roleClanVip, "Слот клана закрыт").catch(() => undefined);
      await site("POST", "/api/bot/shop-revokes/ack", { id: row.id });
      await sleep(250);
    }
  },
};
