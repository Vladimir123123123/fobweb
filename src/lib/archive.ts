import { ChannelType, type Client, type Message } from "discord.js";
import { config } from "../config.js";
import { changeGame, readGame } from "./records.js";

type Transcript = {
  id: string;
  parentId?: string | null;
  messages: {
    fetch(options: { limit: number; before?: string }): Promise<{ size: number; values(): Iterable<Message> } | null>;
  };
};

/** Копирует канал в форум «архив-тикетов». Повторно тот же канал не копирует. */
export async function archiveChannel(client: Client, channel: Transcript, title: string, tagName: string) {
  if (channel.parentId && channel.parentId === config.archiveForumId) return "exists";
  const lines = await transcript(channel);
  const body = ["Переписка по времени, Москва.", "", lines || "Сообщений нет."].join("\n");
  return archiveText(client, title, body, tagName, channel.id);
}

async function transcript(channel: Transcript) {
  const all: Message[] = [];
  let before: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const batch = await channel.messages.fetch(before ? { limit: 100, before } : { limit: 100 }).catch(() => null);
    if (!batch || batch.size === 0) break;
    const pageMessages = [...batch.values()].sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    all.push(...pageMessages);
    before = pageMessages[pageMessages.length - 1]?.id;
    if (batch.size < 100) break;
  }
  return all
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
    .map(line)
    .filter(Boolean)
    .join("\n");
}

function line(message: Message) {
  const time = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(message.createdAt);
  const text = message.content.replace(/\s+/g, " ").trim();
  const files = [...message.attachments.values()].map((file) => file.url).join(" ");
  const body = [text, files].filter(Boolean).join(" ");
  if (!body) return "";
  return `${time} · ${message.author.username}: ${body}`;
}

/** Кладёт текст новым постом форума. Пустая строка — форум недоступен, `exists` — уже архивировали. */
export async function archiveText(client: Client, title: string, body: string, tagName: string, key: string) {
  if (!config.archiveForumId) return "";
  const known = await readGame();
  if (key && known.archived[key]) return "exists";
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const forum = guild ? await guild.channels.fetch(config.archiveForumId).catch(() => null) : null;
  if (!forum || forum.type !== ChannelType.GuildForum) return "";
  const tag = forum.availableTags.find((item) => item.name === tagName);
  const chunks = split(body);
  const thread = await forum.threads
    .create({
      name: title.replace(/\s+/g, " ").trim().slice(0, 100) || "Архив",
      appliedTags: tag ? [tag.id] : [],
      message: { content: chunks[0], allowedMentions: { parse: [] } },
      reason: "Архив FOB",
    })
    .catch(() => null);
  if (!thread) return "";
  for (const chunk of chunks.slice(1)) {
    await thread.send({ content: chunk, allowedMentions: { parse: [] } }).catch(() => undefined);
  }
  if (key) {
    await changeGame((draft) => {
      draft.archived[key] = true;
    });
  }
  return thread.url;
}

function split(text: string) {
  const clean = text.trim().slice(0, 60_000) || "Пусто.";
  const chunks: string[] = [];
  for (let index = 0; index < clean.length; index += 1800) chunks.push(clean.slice(index, index + 1800));
  return chunks;
}
