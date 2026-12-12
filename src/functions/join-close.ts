import type { ButtonInteraction, GuildMember } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { archiveChannel } from "../lib/archive.js";
import { refreshRoster } from "../lib/clan-boards.js";
import { logLine } from "../lib/log.js";
import { addRole } from "../lib/role.js";
import { changeGame, readGame } from "../lib/records.js";
import { isStaff } from "../lib/staff.js";

export const joinClose: BotFunction = {
  id: "join-close",
  what: "Персонал принимает или отклоняет заявку в клан. Принятому выдаётся роль «Верифицированный».",
  async button(interaction) {
    if (interaction.customId !== "fob:join:done" && interaction.customId !== "fob:join:cancel") return false;
    if (!interaction.guild || interaction.guild.id !== config.guildId || !interaction.channel || interaction.channel.isDMBased()) {
      await interaction.reply({ content: "Тикет не с этого сервера.", flags: 64 });
      return true;
    }
    const data = await readGame();
    const ticket = data.joins[interaction.channelId];
    if (!ticket) {
      await interaction.reply({ content: "Эта заявка уже закрыта.", flags: 64 });
      return true;
    }
    if (!isStaff(interaction)) {
      await interaction.reply({ content: "Заявку закрывает роль персонала.", flags: 64 });
      return true;
    }
    await interaction.deferUpdate();
    const accepted = interaction.customId === "fob:join:done";
    if (accepted) {
      if (!config.roleRoster) {
        await interaction.followUp({ content: "Роль «Верифицированный» ещё не создана.", flags: 64 });
        return true;
      }
      const member = await interaction.guild.members.fetch(ticket.discordId).catch(() => null);
      const roleOn = member ? await addRole(member as GuildMember, config.roleRoster, "Вступление в клан") : false;
      if (!roleOn) {
        await interaction.followUp({ content: "Роль «Верифицированный» не выдалась. Поднимите роль бота выше неё и нажмите «Принять» ещё раз.", flags: 64 });
        return true;
      }
      const name = member?.displayName.slice(0, 64) || ticket.name || ticket.discordId;
      await changeGame((draft) => {
        const previous = draft.roster[ticket.discordId];
        draft.roster[ticket.discordId] = {
          discordId: ticket.discordId,
          name,
          steamId: draft.links[ticket.discordId] || previous?.steamId || "",
          at: previous?.at || Date.now(),
        };
        delete draft.joins[interaction.channelId];
      });
      await refreshRoster(interaction.client).catch(() => undefined);
      await notify(interaction, ticket.discordId, "Заявка принята. Тебе выдана роль «Верифицированный»: открылись календарь и запись на мероприятия.");
      await logLine(interaction.client, `В состав принят <@${ticket.discordId}>`);
    } else {
      await changeGame((draft) => {
        delete draft.joins[interaction.channelId];
      });
      await notify(interaction, ticket.discordId, "Заявка в клан отклонена. Можно подать новую из канала «вступление».");
    }
    const title = `Вступление · ${ticket.name || ticket.discordId} · ${accepted ? "принят" : "отклонён"}`;
    await archiveChannel(interaction.client, interaction.channel, title, "тикет").catch(() => undefined);
    await interaction.message.edit({ content: `${interaction.message.content}\n\n${accepted ? "Заявка принята." : "Заявка отклонена."}`, components: [] }).catch(() => undefined);
    const room = interaction.channel;
    setTimeout(() => {
      room.delete("Заявка в клан закрыта").catch(() => undefined);
    }, 15_000);
    return true;
  },
};

async function notify(interaction: ButtonInteraction, discordId: string, text: string) {
  const user = await interaction.client.users.fetch(discordId).catch(() => null);
  const sent = user ? await user.send(text).then(() => true).catch(() => false) : false;
  if (!sent && interaction.channel?.isSendable()) await interaction.channel.send(text).catch(() => undefined);
}
