import type { BotFunction } from "../function.js";
import { changeState, readState } from "../state.js";

export const nickJoin: BotFunction = {
  id: "nick-join",
  what: "Если человека не было на сервере, ник сквада ставится при входе.",
  async onJoin(member) {
    const pending = (await readState()).nicks[member.id];
    if (pending === undefined) return;
    try {
      if ((member.nickname ?? "") !== (pending ?? "")) await member.setNickname(pending, "Ник сквада FOB");
      await changeState((state) => {
        delete state.nicks[member.id];
      });
    } catch (error) {
      console.error(`[nicks] вход ${member.id}: ${error instanceof Error ? error.message : error}`);
    }
  },
};
