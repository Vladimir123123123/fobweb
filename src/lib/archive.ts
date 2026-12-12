import { ChannelType, type Client, type Message } from "discord.js";
import { config } from "../config.js";
import { changeGame, readGame } from "./records.js";

type Transcript = {
  id: string;
  parentId?: string | null;
  messages: {
    fetch(options: { limit: number }): Promise<{ values(): Iterable<Message> }>;
  };
};

/** Копирует канал в форум «архив». Повторно тот же канал не копирует. */
export async function archiveChannel(client: Client, channel: Transcript, title: string, tagName: string) {
  if (channel.parentId && channel.parentId === config.archiveForumId) return "exists";
  const fetched = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const lines = fetched
    ? [...fetched.values()]
        .reverse()
        .filter((message) => message.content.trim())
        .map((message) => `${message.author.username}: ${message.content.replace(/\s+/g, " ").trim()}`)
    : [];
  return archiveText(client, title, lines.join("\n") || "Сообщений нет.", tagName, channel.id);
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
  const clean = text.trim().slice(0, 12000) || "Пусто.";
  const chunks: string[] = [];
  for (let index = 0; index < clean.length; index += 1800) chunks.push(clean.slice(index, index + 1800));
  return chunks;
}
