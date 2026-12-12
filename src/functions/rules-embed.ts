import { EmbedBuilder, type Client, type Embed, type Message, type SendableChannels } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { changeGame, readGame } from "../lib/records.js";

/** Неоновый оранжевый WARDOGS: #FF6B00 */
const ORANGE = 0xff6b00;
const FOOTER = "WARDOGS Community | Будь сильным. Играй честно.";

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
    if (existing?.embeds[0] && sameRules(existing.embeds[0], embed)) {
      message = existing;
    } else if (existing) {
      embed.setTimestamp(new Date());
      message = await existing.edit({ embeds: [embed], allowedMentions: { parse: [] } });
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
    await dropOldLink(channel, client, message.id);
    if (changed) console.log(`[rules] Правила опубликованы в канале ${channelId}`);
  } catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    console.error(`[rules] Не удалось отправить правила: ${text}`);
    throw error;
  }
}

export const rulesEmbed: BotFunction = {
  id: "rules-embed",
  what: "Держит в канале «правила» одно сообщение с правилами WARDOGS.",
  everyMs: 10 * 60_000,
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
    .setTitle("📜 ПРАВИЛА СООБЩЕСТВА WARDOGS")
    .setDescription(
      [
        "Добро пожаловать в **WARDOGS**.",
        "Здесь играют жёстко, но держат слово и уважают своих.",
        "Прочитай правила до первого сообщения в чате и первого выстрела на сервере.",
        "Незнание правил ответственность не снимает.",
      ].join("\n"),
    )
    .addFields(
      {
        name: "🤝 Правила Discord-сервера",
        inline: false,
        value: [
          "• Обращайся к людям уважительно. Оскорбления, травля и унижения запрещены.",
          "• Спам, флуд, капс и массовые упоминания чат не засоряют — за это следует наказание.",
          "• Реклама чужих серверов, товаров и ссылок без разрешения администрации запрещена.",
          "• NSFW, шок-контент и политические споры здесь не публикуют.",
          "• Конфликт описывай в тикете. Общий чат для этого не используется.",
        ].join("\n"),
      },
      {
        name: "🎮 Правила игры на сервере",
        inline: false,
        value: [
          "• Читы, макросы и любой сторонний софт, дающий преимущество, запрещены.",
          "• Баг нашёл — сообщи администрации. Использовать его в бою нельзя.",
          "• Тимкилл и намеренный слив союзников караются.",
          "• В голосовом чате говорят по делу: крик, музыка поверх переговоров и токсичность запрещены.",
          "• Победа ценится только честная. Сила сообщества — в игре по правилам.",
        ].join("\n"),
      },
      {
        name: "🛡️ Правила в клане",
        inline: false,
        value: [
          "• Ивенты клана обязательны. Пропуск без предупреждения офицера считается нарушением.",
          "• Субординация на рейде и в бою обязательна: приказ офицера выполняется.",
          "• Предательство, слив состава, тактики и закрытых каналов ведёт к исключению.",
          "• Передавать аккаунт другому человеку запрещено. За вход с него отвечаешь ты.",
          "• Нужна пауза — напиши офицеру заранее, а не пропадай без слова.",
        ].join("\n"),
      },
      {
        name: "⚖️ Наказания",
        inline: false,
        value: [
          "• **Предупреждение** — первое незначительное нарушение.",
          "• **Мут** — повтор или срыв в текстовом и голосовом чате.",
          "• **Бан** — читы, предательство, реклама и систематическая токсичность.",
          "• Срок зависит от тяжести. За грубое нарушение бан может быть сразу, без предупреждения.",
          "• Не согласен с решением — подай апелляцию тикетом. Ответ администрации по ней окончательный.",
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

async function dropOldLink(channel: SendableChannels, client: Client, keepId: string) {
  if (!("messages" in channel)) return;
  const stale = `Правила: ${config.siteOrigin}/rules`;
  const recent = await channel.messages.fetch({ limit: 30 }).catch(() => null);
  if (!recent) return;
  for (const message of recent.values()) {
    if (message.id === keepId || message.author.id !== client.user?.id) continue;
    if (message.content.trim() !== stale) continue;
    await message.delete().catch(() => undefined);
  }
}

/*
 * Запуск уже вшит в бота: при старте и раз в 10 минут sendRulesEmbed
 * публикует правила в канал «📜・правила».
 * Кнопка «Пересобрать сервер» в «⚙️・управление» делает то же самое.
 * Отдельная команда /setup-rules не нужна.
 */
