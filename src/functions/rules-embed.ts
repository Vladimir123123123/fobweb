import { EmbedBuilder, type Client, type Embed, type Message, type SendableChannels } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { changeGame, readGame } from "../lib/records.js";

/** Неоновый оранжевый WARDOGS: #FF6B00 */
const ORANGE = 0xff6b00;
const FOOTER = "WARDOGS Community | Нарушение фиксируется. Наказание исполняется.";

/**
 * Публикует правила в канал. Если сообщение уже есть, правит его, а не шлёт копию.
 * Клиент должен быть в сети: в футер берётся аватар бота.
 */
export async function sendRulesEmbed(client: Client, channelId: string): Promise<void> {
  try {
    if (!channelId) throw new Error("Не указан канал правил.");
    const channel = await rulesChannel(client, channelId);
    const embed = buildRulesEmbed(client);
    const data = await readGame();
    const messageId = data.boards.rules || "";
    const existing = messageId ? await channel.messages.fetch(messageId).catch(() => null) : null;

    let message: Message;
    let changed = false;
    const untouched = Boolean(existing?.embeds[0]) && !existing?.content && existing?.components.length === 0 && sameRules(existing.embeds[0], embed);
    if (existing && untouched) {
      message = existing;
    } else if (existing) {
      embed.setTimestamp(new Date());
      message = await existing.edit({ content: "", embeds: [embed], components: [], allowedMentions: { parse: [] } });
      changed = true;
    } else {
      embed.setTimestamp(new Date());
      message = await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
      await changeGame((draft) => {
        draft.boards.rules = message.id;
      });
      changed = true;
    }

    if (message.pinnable && !message.pinned) await message.pin().catch(() => undefined);
    const removed = await keepOfficial(channel, message.id);
    if (changed || removed) console.log(`[rules] Правила опубликованы в канале ${channelId}`);
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    console.error(`[rules] Не удалось отправить правила: ${text}`);
    throw error;
  }
}

export const rulesEmbed: BotFunction = {
  id: "rules-embed",
  what: "Держит в канале «правила» одно сообщение с правилами WARDOGS.",
  everyMs: 60_000,
  delayMs: 20_000,
  async tick(client) {
    if (!config.rulesChannelId) return;
    await sendRulesEmbed(client, config.rulesChannelId);
  },
};

function buildRulesEmbed(client: Client) {
  const iconURL = client.user?.displayAvatarURL({ extension: "png", size: 128 });
  return new EmbedBuilder()
    .setColor(ORANGE)
    .setTitle("ПРАВИЛА СООБЩЕСТВА WARDOGS")
    .setDescription(
      [
        "Правила обязательны для каждого участника Discord-сервера и игрового сервера WARDOGS.",
        "Незнание правил от наказания не освобождает.",
        "Ниже единственная действующая редакция. Иная формулировка силы не имеет.",
      ].join("\n"),
    )
    .addFields(
      {
        name: "1. Правила Discord-сервера",
        inline: false,
        value: [
          "1. Оскорбления, травля, угрозы и унижения запрещены.",
          "2. Спам, флуд, капс и массовые упоминания запрещены.",
          "3. Реклама серверов, товаров, услуг и ссылок без разрешения администрации запрещена.",
          "4. Материалы NSFW, шок-контент и политические споры запрещены.",
          "5. Конфликт передаётся администрации тикетом. Разбор в общем чате запрещён.",
        ].join("\n"),
      },
      {
        name: "2. Правила игры на сервере",
        inline: false,
        value: [
          "1. Читы, макросы, скрипты и любой сторонний софт, дающий преимущество, запрещены.",
          "2. Использование ошибок игры запрещено. Об ошибке сообщают администрации и ждут решения.",
          "3. Умышленный урон союзникам и слив команды запрещены.",
          "4. В голосовом чате запрещены крик, посторонний звук, музыка и оскорбления.",
          "5. Выход из боя не отменяет уже совершённое нарушение.",
        ].join("\n"),
      },
      {
        name: "3. Правила клана",
        inline: false,
        value: [
          "1. Участие в мероприятиях клана обязательно. Пропуск без предварительного доклада офицеру является нарушением.",
          "2. Приказ офицера на мероприятии и в бою выполняется.",
          "3. Передача сведений о составе, тактике и закрытых каналах посторонним запрещена.",
          "4. Передача, продажа и совместное использование аккаунта запрещены. За действия с аккаунта отвечает владелец.",
          "5. Отсутствие без доклада офицеру считается нарушением дисциплины.",
        ].join("\n"),
      },
      {
        name: "4. Защита от изменений",
        inline: false,
        value: [
          "1. Изменение файлов игры, клиента, памяти процесса и конфигурации ради преимущества запрещено.",
          "2. Смена ника, маскировка и новый аккаунт для обхода мута или бана запрещены.",
          "3. Обход правила через другой канал, личные сообщения или голосовой чат наказывается как само нарушение.",
          "4. Правка и удаление своих сообщений, чтобы скрыть нарушение, запрещены.",
          "5. Этот текст публикует и восстанавливает только бот. Удаление, правка и подмена сообщения запрещены.",
        ].join("\n"),
      },
      {
        name: "5. Порядок наказания",
        inline: false,
        value: [
          "1. Предупреждение. Администрация называет нарушенный пункт. Повтор переводит на следующую ступень.",
          "2. Мут. Запрет писать и говорить в текстовых и голосовых каналах на срок, который назначает администрация.",
          "3. Кик. Удаление с сервера, если нарушение разовое и дальнейшее пребывание мешает порядку.",
          "4. Бан. Временный или постоянный. Читы, предательство, обход наказания, реклама и передача аккаунта закрываются баном сразу, без предупреждения.",
          "5. Апелляция подаётся только тикетом и только один раз. До решения администрации наказание действует. Решение окончательное.",
        ].join("\n"),
      },
    )
    .setFooter(iconURL ? { text: FOOTER, iconURL } : { text: FOOTER });
}

async function rulesChannel(client: Client, channelId: string): Promise<SendableChannels> {
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;
  if (!channel?.isTextBased() || channel.isDMBased() || !channel.isSendable()) {
    throw new Error(`Канал ${channelId} не найден или в него нельзя писать.`);
  }
  return channel;
}

function sameRules(current: Embed, next: EmbedBuilder) {
  return view(current) === view(next);
}

function view(embed: Embed | EmbedBuilder) {
  const data = embed.toJSON();
  return JSON.stringify({
    title: data.title ?? "",
    description: data.description ?? "",
    color: data.color ?? 0,
    footer: data.footer?.text ?? "",
    icon: Boolean(data.footer?.icon_url),
    fields: (data.fields ?? []).map((field) => [field.name, field.value]),
  });
}

async function keepOfficial(channel: SendableChannels, keepId: string) {
  if (!("messages" in channel)) return 0;
  const recent = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  if (!recent) return 0;
  let removed = 0;
  for (const message of recent.values()) {
    if (message.id === keepId || removed >= 20) continue;
    const deleted = await message.delete().then(() => true).catch(() => false);
    if (deleted) removed += 1;
  }
  return removed;
}

/*
 * Запуск уже вшит в бота: при старте и раз в минуту sendRulesEmbed
 * публикует правила в канал «📜・правила» и возвращает прежний текст, если его изменили.
 * Кнопка «Пересобрать сервер» в «⚙️・управление» делает то же самое.
 * Отдельная команда /setup-rules не нужна.
 */
