import type { ButtonInteraction, GuildMember } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { archiveChannel } from "../lib/archive.js";
import { logLine } from "../lib/log.js";
import { addRole } from "../lib/role.js";
import { changeGame, readGame, withPlayer } from "../lib/records.js";
import { ticketButtons, ticketText } from "../lib/verify-view.js";

function staff(interaction: ButtonInteraction) {
  if (!interaction.guild || interaction.guild.id !== config.guildId || !config.ticketStaffRoleId) return false;
  const member = interaction.member;
  if (!member || !("roles" in member)) return false;
  const roles = member.roles;
  return Boolean("cache" in roles && roles.cache.has(config.ticketStaffRoleId));
}

export const verifyClose: BotFunction = {
  id: "verify-close",
  what: "В тикете игрок включает роль сида, персонал подтверждает Steam и закрывает привязку.",
  async button(interaction) {
    if (interaction.customId !== "fob:verify:seed" && interaction.customId !== "fob:verify:done" && interaction.customId !== "fob:verify:cancel") {
      return false;
    }
    if (!interaction.guild || interaction.guild.id !== config.guildId || !interaction.channel) {
      await interaction.reply({ content: "Тикет не с этого сервера.", flags: 64 });
      return true;
    }
    const data = await readGame();
    const ticket = data.tickets[interaction.channelId];
    if (!ticket) {
      await interaction.reply({ content: "Этот тикет уже закрыт.", flags: 64 });
      return true;
    }
    if (interaction.customId === "fob:verify:seed") {
      if (interaction.user.id !== ticket.discordId) {
        await interaction.reply({ content: "Роль сида выбирает автор тикета.", flags: 64 });
        return true;
      }
      ticket.seed = !ticket.seed;
      await changeGame((draft) => {
        const row = draft.tickets[interaction.channelId];
        if (row) row.seed = ticket.seed;
      });
      await interaction.update({ content: ticketText(ticket), components: [ticketButtons(ticket.seed)] });
      return true;
    }
    if (!staff(interaction)) {
      await interaction.reply({ content: "Подтверждает роль персонала.", flags: 64 });
      return true;
    }
    if (interaction.customId === "fob:verify:cancel") {
      await interaction.deferUpdate();
      await changeGame((draft) => {
        delete draft.tickets[interaction.channelId];
      });
      await interaction.message.edit({ content: `${interaction.message.content}\n\nВерификация отклонена.`, components: [] }).catch(() => undefined);
      await notify(interaction, ticket.discordId, "Верификация отклонена. Можно открыть новый тикет и указать свой Steam.");
      await keepArchive(interaction, `Верификация · ${ticket.persona || ticket.discordId} · отклонена`);
      closeRoom(interaction);
      return true;
    }
    if (!/^\d{17}$/.test(ticket.steamId)) {
      await interaction.reply({ content: "В тикете ещё нет SteamID64 или ссылки на профиль.", flags: 64 });
      return true;
    }
    await interaction.deferUpdate();
    const prior = await readGame();
    const existing = prior.players[ticket.steamId];
    const fresh = !existing?.verified || existing.discordId !== ticket.discordId;
    let roleOn = false;
    if (ticket.seed && config.roleSeed) {
      const member = await interaction.guild.members.fetch(ticket.discordId).catch(() => null);
      roleOn = member ? await addRole(member as GuildMember, config.roleSeed, "Верификация: роль сида") : false;
    }
    await changeGame((draft) => {
      const steamId = ticket.steamId;
      const discordId = ticket.discordId;
      for (const [id, linked] of Object.entries(draft.links)) {
        if (linked === steamId && id !== discordId) delete draft.links[id];
      }
      const previousSteam = draft.links[discordId];
      if (previousSteam && previousSteam !== steamId && draft.players[previousSteam]) {
        draft.players[previousSteam] = withPlayer(draft.players[previousSteam], {
          discordId: "",
          verified: false,
          seedRole: false,
        });
        delete draft.catchups[previousSteam];
      }
      const player = draft.players[steamId];
      const fresh = !player?.verified || player.discordId !== discordId;
      draft.links[discordId] = steamId;
      draft.players[steamId] = withPlayer(player, {
        name: ticket.persona || player?.name || steamId,
        discordId,
        verified: true,
        seedRole: roleOn || player?.seedRole === true,
        lastSeen: player?.lastSeen || Date.now(),
      });
      if (fresh) draft.catchups[steamId] = { before: "", collect: true, pages: [], queue: [] };
      delete draft.tickets[interaction.channelId];
    });
    const seedLine = roleOn
      ? `Роль сида выдана: ${config.seedCoins} очка в минуту, лимит ${config.seedCap} в сутки.`
      : ticket.seed
        ? "Роль сида не выдалась. Поднимите роль бота выше роли «Сид» и нажмите её в новом тикете."
        : "Роль сида не выбрана. Её можно включить новым тикетом.";
    const text = [
      "Верификация пройдена.",
      `Steam \`${ticket.steamId}\` привязан к этому Discord.`,
      fresh ? "Прошлые матчи подтягиваются в ELO, уже сыгранное сохранится." : "Привязка уже была, рейтинг на месте.",
      seedLine,
    ].join("\n");
    await notify(interaction, ticket.discordId, text);
    await logLine(
      interaction.client,
      `Верификация <@${ticket.discordId}> · Steam \`${ticket.steamId}\`${roleOn ? " · роль сида" : ""}${fresh ? "" : " · повторно"}`,
    );
    await interaction.message.edit({ content: `${ticketText(ticket)}\n\nПривязка отправлена в личку.`, components: [] }).catch(() => undefined);
    await keepArchive(interaction, `Верификация · ${ticket.persona || ticket.steamId}`);
    closeRoom(interaction);
    return true;
  },
};

async function notify(interaction: ButtonInteraction, discordId: string, text: string) {
  const user = await interaction.client.users.fetch(discordId).catch(() => null);
  const sent = user ? await user.send(text).then(() => true).catch(() => false) : false;
  if (!sent && interaction.channel?.isSendable()) await interaction.channel.send(text).catch(() => undefined);
}

async function keepArchive(interaction: ButtonInteraction, title: string) {
  const room = interaction.channel;
  if (!room || !room.isTextBased() || room.isDMBased()) return;
  await archiveChannel(interaction.client, room, title, "тикет").catch(() => undefined);
}

function closeRoom(interaction: ButtonInteraction) {
  const room = interaction.channel;
  if (!room || room.isDMBased()) return;
  setTimeout(() => {
    room.delete("Верификация закрыта").catch(() => undefined);
  }, 15_000);
}
