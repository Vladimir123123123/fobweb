import { Locale, SlashCommandBuilder } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { eventRows, eventText, refreshCalendar, tellClan } from "../lib/clan-boards.js";
import { changeGame, type ClanEvent } from "../lib/records.js";
import { isStaff } from "../lib/staff.js";
import { parseWhen } from "../lib/when.js";

export const eventCreate: BotFunction = {
  id: "event-create",
  what: "Команда /event: персонал создаёт мероприятие. Участник с [FOB] выбирает до 3 специальностей.",
  command: new SlashCommandBuilder()
    .setName("event")
    .setNameLocalization(Locale.Russian, "мероприятие")
    .setDescription("Создать мероприятие клана")
    .setDescriptionLocalization(Locale.Russian, "Создать мероприятие клана")
    .addStringOption((option) => option.setName("title").setDescription("Название").setRequired(true).setMinLength(2).setMaxLength(80))
    .addStringOption((option) =>
      option.setName("when").setDescription("Дата, например 20.12.2026 19:00").setRequired(true).setMinLength(2).setMaxLength(40),
    )
    .addStringOption((option) => option.setName("about").setDescription("Коротко о мероприятии").setMaxLength(400))
    .addIntegerOption((option) => option.setName("places").setDescription("Сколько мест, пусто — без лимита").setMinValue(1).setMaxValue(99)),
  async run(interaction) {
    if (!isStaff(interaction)) {
      await interaction.editReply("Мероприятие создаёт роль персонала.");
      return;
    }
    if (!config.eventsChannelId || !interaction.guild) {
      await interaction.editReply("Канал мероприятий ещё готовится.");
      return;
    }
    const channel = await interaction.guild.channels.fetch(config.eventsChannelId).catch(() => null);
    if (!channel?.isTextBased() || channel.isDMBased()) {
      await interaction.editReply("Канал мероприятий не найден.");
      return;
    }
    const title = interaction.options.getString("title", true).trim();
    const when = interaction.options.getString("when", true).trim();
    const about = interaction.options.getString("about")?.trim() || "";
    const places = interaction.options.getInteger("places") || 0;
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const event: ClanEvent = {
      id,
      title,
      when,
      at: parseWhen(when),
      about,
      places,
      signups: [],
      names: {},
      specs: {},
      messageId: "",
      closed: false,
      pingDay: false,
      pingHour: false,
    };
    const message = await channel.send({
      content: eventText(event),
      components: eventRows(id),
      allowedMentions: { parse: [] },
    });
    event.messageId = message.id;
    await changeGame((draft) => {
      draft.events[id] = event;
    });
    await refreshCalendar(interaction.client).catch(() => undefined);
    const url = `https://discord.com/channels/${config.guildId}/${channel.id}/${message.id}`;
    await tellClan(interaction.client, [`Новое мероприятие **${title}** — ${when}.`, `Запись и до 3 специальностей: ${url}`].join("\n")).catch(
      () => undefined,
    );
    const date = event.at ? "" : " Дата не распознана, напоминания за сутки и за час не придут. Формат: 20.12.2026 19:00.";
    await interaction.editReply(`Мероприятие **${title}** опубликовано в <#${channel.id}>, календаре и чате клана.${date}`);
  },
};
