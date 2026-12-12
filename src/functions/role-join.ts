import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { addRole } from "../lib/role.js";
import { readState } from "../state.js";

export const roleJoin: BotFunction = {
  id: "role-join",
  what: "Если роль купили до входа на сервер, она выдаётся при входе.",
  async onJoin(member) {
    const state = await readState();
    const now = Date.now();
    if (config.roleClanVip && new Date(state.clanUntil[member.id] || 0).getTime() > now) {
      await addRole(member, config.roleClanVip, "Клановый слот FOB");
    }
    if (config.roleVeteran && new Date(state.veteranUntil[member.id] || 0).getTime() > now) {
      await addRole(member, config.roleVeteran, "Ветеран FOB");
    }
  },
};
