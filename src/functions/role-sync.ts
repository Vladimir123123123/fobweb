import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { liveIds, syncRole } from "../lib/role.js";
import { rejected, site } from "../site.js";
import { changeState, readState } from "../state.js";

type Holder = { discordId: string };

export const roleSync: BotFunction = {
  id: "role-sync",
  what: "Сверяет роли клана и ветерана со списками сайта и снимает лишние.",
  everyMs: 5 * 60_000,
  delayMs: 15_000,
  async tick(client) {
    const now = Date.now();
    await changeState((draft) => {
      for (const [id, until] of Object.entries(draft.clanUntil)) {
        if (new Date(until).getTime() <= now) delete draft.clanUntil[id];
      }
      for (const [id, until] of Object.entries(draft.veteranUntil)) {
        if (new Date(until).getTime() <= now) delete draft.veteranUntil[id];
      }
    });
    const fresh = await readState();
    const clanWanted = liveIds(fresh.clanUntil, now);
    const veteranWanted = liveIds(fresh.veteranUntil, now);
    const guild = await client.guilds.fetch(config.guildId);
    if (config.roleClanVip) {
      const holders = await site<{ holders?: Holder[] }>("GET", "/api/bot/clan-slots");
      if (!rejected("clan-slots", holders.status) && holders.status < 400) {
        for (const row of holders.data?.holders ?? []) clanWanted.add(row.discordId);
        await syncRole(guild, config.roleClanVip, clanWanted, "Клановый слот FOB");
      }
    }
    if (config.roleVeteran) {
      const buyers = await site<{ discordIds?: string[] }>("GET", "/api/bot/shop-vip-buyers");
      if (!rejected("veteran", buyers.status) && buyers.status < 400) {
        for (const id of buyers.data?.discordIds ?? []) veteranWanted.add(id);
        await syncRole(guild, config.roleVeteran, veteranWanted, "Ветеран FOB");
      }
    }
  },
};
