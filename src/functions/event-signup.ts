import type { ButtonInteraction, StringSelectMenuInteraction } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { archiveText } from "../lib/archive.js";
import { classIds } from "../lib/classes.js";
import { eventRows, eventText, refreshCalendar } from "../lib/clan-boards.js";
import { memberShowsFob } from "../lib/fob.js";
import { changeGame, readGame } from "../lib/records.js";
import { hasRole, isStaff } from "../lib/staff.js";

function canJoin(interaction: ButtonInteraction | StringSelectMenuInteraction) {
  if (isStaff(interaction)) return true;
  if (hasRole(interaction.member, config.roleFob)) return true;
  return interaction.member ? memberShowsFob(interaction.member) : false;
}

export const eventSignup: BotFunction = {
  id: "event-signup",
  what: "Запись на мероприятие: до 3 специальностей. Персонал завершает и отправляет список в архив.",
  async select(interaction) {
    const [scope, group, action, id] = interaction.customId.split(":");
    if (scope !== "fob" || group !== "event" || action !== "specs" || !id) return false;
    return saveSpecs(interaction, id);
  },
  async button(interaction) {
    const [scope, group, action, id] = interaction.customId.split(":");
    if (scope !== "fob" || group !== "event" || !id) return false;
    if (action !== "join" && action !== "leave" && action !== "done") return false;
    if (!interaction.guild || interaction.guild.id !== config.guildId) {
      await interaction.reply({ content: "Мероприятие не с этого сервера.", flags: 64 });
      return true;
    }
    const data = await readGame();
    const event = data.events[id];
    if (!event || event.closed) {
      await interaction.reply({ content: "Это мероприятие уже закрыто.", flags: 64 });
      return true;
    }
    if (action === "join") {
      if (!canJoin(interaction)) {
        await interaction.reply({ content: "Запись открыта тем, у кого в нике есть [FOB].", flags: 64 });
        return true;
      }
      await interaction.update({ content: eventText(event), components: eventRows(id), allowedMentions: { parse: [] } });
      await interaction.followUp({ content: "Выбери до 3 специальностей в списке сообщения.", flags: 64 });
      return true;
    }
    if (action === "done") {
      if (!isStaff(interaction)) {
        await interaction.reply({ content: "Завершает мероприятие роль персонала.", flags: 64 });
        return true;
      }
      await interaction.deferUpdate();
      const lines = [
        eventText(event),
        "",
        `Завершил: ${interaction.user.username}`,
      ];
      const url = await archiveText(interaction.client, `Событие · ${event.title}`, lines.join("\n"), "событие", `event:${id}`).catch(() => "");
      await changeGame((draft) => {
        const row = draft.events[id];
        if (row) row.closed = true;
      });
      await interaction.message.delete().catch(() => undefined);
      await refreshCalendar(interaction.client).catch(() => undefined);
      await interaction.followUp({
        content: url && url !== "exists" ? `Мероприятие в архиве: ${url}` : "Мероприятие закрыто.",
        flags: 64,
      });
      return true;
    }
    if (!canJoin(interaction)) {
      await interaction.reply({ content: "Запись открыта тем, у кого в нике есть [FOB].", flags: 64 });
      return true;
    }
    const userId = interaction.user.id;
    let note = "";
    const saved = await changeGame((draft) => {
      const row = draft.events[id];
      if (!row || row.closed) {
        note = "closed";
        return;
      }
      row.signups = row.signups.filter((item) => item !== userId);
      delete row.specs[userId];
    });
    if (note === "closed") {
      await interaction.reply({ content: "Это мероприятие уже закрыто.", flags: 64 });
      return true;
    }
    if (note === "full") {
      await interaction.reply({ content: "Свободных мест нет.", flags: 64 });
      return true;
    }
    if (note === "already") {
      await interaction.reply({ content: "Ты уже в списке.", flags: 64 });
      return true;
    }
    const fresh = saved.events[id];
    if (!fresh) {
      await interaction.reply({ content: "Мероприятие не найдено.", flags: 64 });
      return true;
    }
    await interaction.update({ content: eventText(fresh), components: eventRows(id), allowedMentions: { parse: [] } });
    await refreshCalendar(interaction.client).catch(() => undefined);
    return true;
  },
};

async function saveSpecs(interaction: StringSelectMenuInteraction, id: string) {
  if (!interaction.guild || interaction.guild.id !== config.guildId) {
    await interaction.reply({ content: "Мероприятие не с этого сервера.", flags: 64 });
    return true;
  }
  if (!canJoin(interaction)) {
    await interaction.reply({ content: "Запись открыта тем, у кого в нике есть [FOB].", flags: 64 });
    return true;
  }
  const picked = classIds(interaction.values);
  if (!picked.length) {
    await interaction.reply({ content: "Выбери хотя бы одну специальность.", flags: 64 });
    return true;
  }
  const userId = interaction.user.id;
  const name = interaction.member && "displayName" in interaction.member ? interaction.member.displayName.slice(0, 64) : interaction.user.username;
  let note = "";
  const saved = await changeGame((draft) => {
    const row = draft.events[id];
    if (!row || row.closed) {
      note = "closed";
      return;
    }
    const already = row.signups.includes(userId);
    if (!already && row.places > 0 && row.signups.length >= row.places) {
      note = "full";
      return;
    }
    if (!already) row.signups.push(userId);
    row.names[userId] = name;
    row.specs[userId] = picked;
  });
  if (note === "closed") {
    await interaction.reply({ content: "Это мероприятие уже закрыто.", flags: 64 });
    return true;
  }
  if (note === "full") {
    await interaction.reply({ content: "Свободных мест нет.", flags: 64 });
    return true;
  }
  const fresh = saved.events[id];
  if (!fresh) {
    await interaction.reply({ content: "Мероприятие не найдено.", flags: 64 });
    return true;
  }
  await interaction.update({ content: eventText(fresh), components: eventRows(id), allowedMentions: { parse: [] } });
  await refreshCalendar(interaction.client).catch(() => undefined);
  return true;
}
