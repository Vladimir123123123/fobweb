import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { archiveText } from "../lib/archive.js";
import { eventButtons, eventText, refreshCalendar } from "../lib/clan-boards.js";
import { changeGame, readGame } from "../lib/records.js";
import { hasRole, isStaff } from "../lib/staff.js";

export const eventSignup: BotFunction = {
  id: "event-signup",
  what: "Кнопки мероприятия: состав записывается и снимает запись, персонал завершает и отправляет список в архив.",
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
    if (!isStaff(interaction) && !hasRole(interaction.member, config.roleRoster)) {
      await interaction.reply({ content: "Запись открыта составу клана.", flags: 64 });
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
      if (action === "join") {
        if (row.signups.includes(userId)) {
          note = "already";
          return;
        }
        if (row.places > 0 && row.signups.length >= row.places) {
          note = "full";
          return;
        }
        row.signups.push(userId);
        row.names[userId] = name;
      } else {
        row.signups = row.signups.filter((item) => item !== userId);
      }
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
    await interaction.update({ content: eventText(fresh), components: [eventButtons(id)], allowedMentions: { parse: [] } });
    await refreshCalendar(interaction.client).catch(() => undefined);
    return true;
  },
};
