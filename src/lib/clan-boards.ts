import { ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, type Client } from "discord.js";
import { config } from "../config.js";
import { publishBoard } from "./board-post.js";
import { CLASSES, className } from "./classes.js";
import { changeGame, readGame, type ClanEvent, type RosterMember } from "./records.js";

export function rosterText(roster: Record<string, RosterMember>) {
  const list = Object.values(roster).sort((a, b) => a.at - b.at || a.name.localeCompare(b.name, "ru"));
  if (!list.length) return "Состав пуст. Человека добавляет принятый тикет в канале «вступление».";
  const lines = [`Состав клана: **${list.length}**`, ""];
  for (const [index, member] of list.entries()) {
    const date = new Intl.DateTimeFormat("ru-RU", {
      timeZone: "Europe/Moscow",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(member.at || Date.now());
    lines.push(`${index + 1}. **${member.name}** — с ${date}${member.steamId ? ` · \`${member.steamId}\`` : ""}`);
  }
  return lines.join("\n");
}

export function calendarText(events: Record<string, ClanEvent>) {
  const open = Object.values(events)
    .filter((event) => !event.closed)
    .sort((a, b) => (a.at || Number.MAX_SAFE_INTEGER) - (b.at || Number.MAX_SAFE_INTEGER) || a.title.localeCompare(b.title, "ru"));
  if (!open.length) return "Ближайших мероприятий нет. Персонал создаёт их командой /event.";
  const lines = ["Календарь мероприятий", ""];
  for (const event of open) {
    const seats = event.places > 0 ? `${event.signups.length}/${event.places}` : String(event.signups.length);
    lines.push(`**${event.title}**`);
    lines.push(`${event.when} · записалось ${seats}`);
    if (event.about) lines.push(event.about);
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function eventText(event: ClanEvent) {
  const seats = event.places > 0 ? `${event.signups.length}/${event.places}` : String(event.signups.length);
  const counts = new Map<string, number>();
  for (const id of event.signups) {
    for (const spec of event.specs[id] ?? []) counts.set(spec, (counts.get(spec) ?? 0) + 1);
  }
  const summary = [...counts.entries()].map(([id, count]) => `${className(id)} ${count}`).filter((line) => !line.startsWith(" "));
  const people = event.signups.length
    ? event.signups
        .map((id, index) => {
          const specs = (event.specs[id] ?? []).map(className).filter(Boolean).join(", ");
          return `${index + 1}. **${event.names[id] || id}**${specs ? ` — ${specs}` : ""}`;
        })
        .join("\n")
    : "Пока никто не записался.";
  return [`**${event.title}**`, event.when, event.about, `Записалось: ${seats}. До 3 специальностей.`, summary.join(" · "), "", people]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1900);
}

export function eventRows(id: string) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`fob:event:specs:${id}`)
    .setPlaceholder("До 3 специальностей")
    .setMinValues(1)
    .setMaxValues(3)
    .addOptions(CLASSES.map((item) => ({ label: item.name, value: item.id })));
  return [
    new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`fob:event:leave:${id}`).setLabel("Снять запись").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`fob:event:done:${id}`).setLabel("Завершить").setStyle(ButtonStyle.Danger),
    ),
  ];
}

export async function tellClan(client: Client, content: string, users: string[] = []) {
  if (!config.clanChatChannelId) return;
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(config.clanChatChannelId).catch(() => null) : null;
  if (!channel?.isTextBased() || channel.isDMBased() || !channel.isSendable()) return;
  await channel.send({
    content: content.slice(0, 1900),
    allowedMentions: { parse: [], users: users.slice(0, 40) },
  });
}

export async function refreshRoster(client: Client) {
  if (!config.rosterChannelId) return;
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const live = guild ? await guild.members.fetch().catch(() => null) : null;
  if (live && config.roleRoster) {
    await changeGame((draft) => {
      for (const [id, row] of Object.entries(draft.roster)) {
        const member = live.get(id);
        if (!member || !member.roles.cache.has(config.roleRoster)) {
          delete draft.roster[id];
          continue;
        }
        row.name = member.displayName.slice(0, 64);
      }
    });
  }
  const data = await readGame();
  await publishBoard(client, config.rosterChannelId, "roster", rosterText(data.roster));
}

export async function refreshCalendar(client: Client) {
  if (!config.calendarChannelId) return;
  const data = await readGame();
  await publishBoard(client, config.calendarChannelId, "calendar", calendarText(data.events));
}
