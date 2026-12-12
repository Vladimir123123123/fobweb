import { ChannelType, PermissionFlagsBits, type Guild, type GuildBasedChannel, type OverwriteResolvable } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { sleep } from "../util.js";

const reason = "Структура сервера FOB";

type Mode = "public" | "readonly" | "staff" | "clan";

const talk = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.ManageMessages,
  PermissionFlagsBits.CreatePublicThreads,
  PermissionFlagsBits.SendMessagesInThreads,
];

function overwrites(guild: Guild, mode: Mode): OverwriteResolvable[] | undefined {
  if (mode === "public") return undefined;
  const everyone = guild.roles.everyone.id;
  const staff = config.ticketStaffRoleId;
  const roster = config.roleRoster;
  const bot = botAllow(guild);
  if (mode === "readonly") {
    const rows: OverwriteResolvable[] = [
      {
        id: everyone,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
        deny: [PermissionFlagsBits.SendMessages],
      },
    ];
    if (staff) {
      rows.push({
        id: staff,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
      });
    }
    if (bot) rows.push(bot);
    return rows;
  }
  const rows: OverwriteResolvable[] = [{ id: everyone, deny: [PermissionFlagsBits.ViewChannel] }];
  if (staff) rows.push({ id: staff, allow: talk });
  if (mode === "clan" && roster) {
    rows.push({
      id: roster,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory],
      deny: [PermissionFlagsBits.SendMessages],
    });
  }
  if (bot) rows.push(bot);
  return rows;
}

function botAllow(guild: Guild): OverwriteResolvable | null {
  const botId = guild.client.user?.id;
  if (!botId) return null;
  return { id: botId, allow: talk };
}

async function ensureRole(guild: Guild, name: string, color: number, envId: string, mentionable: boolean) {
  if (envId) {
    const current = await guild.roles.fetch(envId).catch(() => null);
    if (current) return { role: current, created: false };
  }
  const named = guild.roles.cache.find((role) => role.name === name);
  if (named) return { role: named, created: false };
  const role = await guild.roles.create({ name, color, hoist: true, mentionable, reason });
  await sleep(400);
  return { role, created: true };
}

function titled(icon: string, name: string) {
  return `${icon}・${name}`;
}

function findChannel(guild: Guild, name: string, type: ChannelType, parentId: string | undefined) {
  return guild.channels.cache.find(
    (channel) =>
      channel.type === type &&
      channel.name.toLowerCase() === name.toLowerCase() &&
      (parentId ? channel.parentId === parentId : channel.type === ChannelType.GuildCategory || !parentId),
  );
}

async function renameTo(channel: GuildBasedChannel, name: string) {
  if (channel.isThread() || channel.name.toLowerCase() === name.toLowerCase()) return channel;
  await channel.setName(name, reason).catch((error: unknown) => {
    console.error(`[server-structure] не переименовался #${channel.name}: ${error instanceof Error ? error.message : error}`);
  });
  await sleep(400);
  return channel;
}

async function reuseChannel(guild: Guild, name: string, type: ChannelType, parentId: string | undefined, envId: string) {
  if (envId) {
    const current = await guild.channels.fetch(envId).catch(() => null);
    if (current && current.type === type) return renameTo(current, name);
  }
  const named = findChannel(guild, name, type, parentId);
  if (named) return named;
  const mark = name.indexOf("・");
  const plain = mark === -1 ? "" : name.slice(mark + 1);
  if (!plain) return null;
  const legacy = findChannel(guild, plain, type, parentId);
  if (!legacy) return null;
  return renameTo(legacy, name);
}

async function ensureChannel(
  guild: Guild,
  name: string,
  type: ChannelType.GuildCategory | ChannelType.GuildText | ChannelType.GuildVoice,
  parentId: string | undefined,
  envId: string,
  mode: Mode,
  topic?: string,
) {
  const existing = await reuseChannel(guild, name, type, parentId, envId);
  if (existing) return { channel: existing, created: false };
  const channel = await guild.channels.create({
    name,
    type,
    parent: parentId,
    topic,
    permissionOverwrites: overwrites(guild, mode),
    reason,
  });
  await sleep(400);
  return { channel, created: true };
}

export const serverStructure: BotFunction = {
  id: "server-structure",
  what: "Достраивает роли, категории и каналы сервера FOB и удаляет каналы вне этой структуры. Роли не удаляет. Голосовые внутри «🔊・Голос» и открытые тикеты остаются.",
  async tick(client) {
    const guild = await client.guilds.fetch(config.guildId);
    await guild.roles.fetch();
    await guild.channels.fetch();
    let created = 0;

    const staff = await ensureRole(guild, "Персонал", 0x5865f2, config.ticketStaffRoleId, true);
    const clan = await ensureRole(guild, "Клановый VIP", 0xf1c40f, config.roleClanVip, false);
    const veteran = await ensureRole(guild, "Ветеран", 0x9b59b6, config.roleVeteran, false);
    const seed = await ensureRole(guild, "Сид", 0x1abc9c, config.roleSeed, false);
    const roster = await ensureRole(guild, "Состав", 0xe67e22, config.roleRoster, true);
    config.ticketStaffRoleId = staff.role.id;
    config.roleClanVip = clan.role.id;
    config.roleVeteran = veteran.role.id;
    config.roleSeed = seed.role.id;
    config.roleRoster = roster.role.id;
    created += Number(staff.created) + Number(clan.created) + Number(veteran.created) + Number(seed.created) + Number(roster.created);

    const info = await category(guild, titled("📌", "Инфо"), "public");
    const rating = await category(guild, titled("🏆", "Рейтинг"), "public");
    const requests = await category(guild, titled("📥", "Заявки"), "public");
    const tickets = await category(guild, titled("🎫", "Тикеты"), "staff");
    const management = await category(guild, titled("🛡️", "Менеджмент"), "staff");
    const clanRoom = await category(guild, titled("⚔️", "Клан"), "clan");
    const voice = await category(guild, titled("🔊", "Голос"), "public");
    created +=
      Number(info.created) +
      Number(rating.created) +
      Number(requests.created) +
      Number(tickets.created) +
      Number(management.created) +
      Number(clanRoom.created) +
      Number(voice.created);

    const rules = await text(guild, titled("📜", "правила"), info.channel.id, "", "readonly", "Правила сервера FOB.");
    const clanRules = await text(guild, titled("📋", "правила-клана"), info.channel.id, config.clanRulesChannelId, "readonly", "Правила клана. Пишет персонал.");
    const charter = await text(guild, titled("📘", "устав"), info.channel.id, config.charterChannelId, "readonly", "Устав клана. Пишет персонал.");
    const news = await text(guild, titled("📰", "новости"), info.channel.id, "", "readonly", "Новости сервера.");
    const quests = await text(guild, titled("🎯", "квесты"), info.channel.id, config.questChannelId, "readonly", "Готовые квесты. Награда забирается на сайте.");
    const party = await text(guild, titled("🎮", "поиск-пати"), requests.channel.id, "", "public", "Сбор пати.");
    const verify = await text(
      guild,
      titled("✅", "верификация"),
      requests.channel.id,
      config.verifyChannelId,
      "readonly",
      "Тикет верификации: Steam для рейтинга и роли сида.",
    );
    const join = await text(
      guild,
      titled("📝", "вступление"),
      requests.channel.id,
      config.joinChannelId,
      "readonly",
      "Тикет на вступление в клан.",
    );
    const log = await text(guild, titled("📒", "журнал"), tickets.channel.id, config.logChannelId, "staff", "Привязки Discord и служебные записи.");
    const elo = await text(guild, titled("🏅", "рейтинг-elo"), rating.channel.id, config.eloChannelId, "readonly", "Топ ELO. Пишет бот.");
    const seedBoardChannel = await text(guild, titled("🌱", "рейтинг-сид"), rating.channel.id, config.seedChannelId, "readonly", "Топ сида за сегодня. Пишет бот.");
    const clans = await text(guild, titled("🏰", "топ-кланов"), rating.channel.id, config.clanChannelId, "readonly", "Кланы на игровом сервере и сколько в каждом игроков.");
    const desk = await text(guild, titled("🛡️", "менеджмент"), management.channel.id, config.managementChannelId, "staff", "Канал персонала.");
    const rosterChannel = await text(guild, titled("👥", "состав"), management.channel.id, config.rosterChannelId, "staff", "Список состава клана. Пишет бот.");
    const archive = await forum(guild, titled("🗄️", "архив"), management.channel.id, config.archiveForumId);
    const calendar = await text(guild, titled("📅", "календарь"), clanRoom.channel.id, config.calendarChannelId, "clan", "Ближайшие мероприятия. Пишет бот.");
    const meetups = await text(guild, titled("🎉", "мероприятия"), clanRoom.channel.id, config.eventsChannelId, "clan", "Запись на мероприятия.");
    created += [rules, clanRules, charter, news, quests, party, verify, join, log, elo, seedBoardChannel, clans, desk, rosterChannel, archive, calendar, meetups].filter(
      (item) => item.created,
    ).length;

    config.ticketCategoryId = tickets.channel.id;
    config.questChannelId = quests.channel.id;
    config.logChannelId = log.channel.id;
    config.verifyChannelId = verify.channel.id;
    config.joinChannelId = join.channel.id;
    config.eloChannelId = elo.channel.id;
    config.seedChannelId = seedBoardChannel.channel.id;
    config.clanChannelId = clans.channel.id;
    config.managementChannelId = desk.channel.id;
    config.rosterChannelId = rosterChannel.channel.id;
    config.clanRulesChannelId = clanRules.channel.id;
    config.charterChannelId = charter.channel.id;
    config.calendarChannelId = calendar.channel.id;
    config.eventsChannelId = meetups.channel.id;
    config.archiveForumId = archive.channel.id;
    await allowBot(elo.channel);
    await allowBot(seedBoardChannel.channel);
    await allowBot(clans.channel);
    await allowBot(desk.channel);
    await allowBot(rosterChannel.channel);
    await allowBot(calendar.channel);
    await allowBot(meetups.channel);
    await allowBot(archive.channel);

    const lobby = await voiceChannel(guild, titled("🎧", "Лобби"), voice.channel.id);
    const maker = await voiceChannel(guild, titled("🔊", "Создать комнату"), voice.channel.id);
    created += Number(lobby.created) + Number(maker.created);
    const removed = await dropExtra(guild, [
      info.channel.id,
      rating.channel.id,
      requests.channel.id,
      tickets.channel.id,
      management.channel.id,
      clanRoom.channel.id,
      voice.channel.id,
      rules.channel.id,
      clanRules.channel.id,
      charter.channel.id,
      news.channel.id,
      quests.channel.id,
      party.channel.id,
      verify.channel.id,
      join.channel.id,
      log.channel.id,
      elo.channel.id,
      seedBoardChannel.channel.id,
      clans.channel.id,
      desk.channel.id,
      rosterChannel.channel.id,
      archive.channel.id,
      calendar.channel.id,
      meetups.channel.id,
      lobby.channel.id,
      maker.channel.id,
    ], tickets.channel.id, voice.channel.id);

    if (rules.created && rules.channel.isTextBased()) {
      await rules.channel.send(`Правила: ${config.siteOrigin}/rules`).catch(() => undefined);
    }
    if (clanRules.created && clanRules.channel.isTextBased() && !clanRules.channel.isDMBased()) {
      await clanRules.channel.send("Персонал пишет сюда правила клана.").catch(() => undefined);
    }
    if (charter.created && charter.channel.isTextBased() && !charter.channel.isDMBased()) {
      await charter.channel.send("Персонал пишет сюда устав клана.").catch(() => undefined);
    }
    console.log(`[server-structure] структура на месте, создано новых объектов: ${created}, удалено лишних каналов: ${removed}`);
  },
};

function category(guild: Guild, name: string, mode: Mode) {
  return ensureChannel(guild, name, ChannelType.GuildCategory, undefined, "", mode).then((result) => ({
    ...result,
    channel: result.channel as GuildBasedChannel,
  }));
}

function text(guild: Guild, name: string, parentId: string, envId: string, mode: Mode, topic: string) {
  return ensureChannel(guild, name, ChannelType.GuildText, parentId, envId, mode, topic);
}

function voiceChannel(guild: Guild, name: string, parentId: string) {
  return ensureChannel(guild, name, ChannelType.GuildVoice, parentId, "", "public");
}

async function forum(guild: Guild, name: string, parentId: string, envId: string) {
  const existing = await reuseChannel(guild, name, ChannelType.GuildForum, parentId, envId);
  if (existing?.type === ChannelType.GuildForum) return { channel: existing, created: false };
  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildForum,
    parent: parentId,
    topic: "Архив тикетов, топиков и завершённых мероприятий.",
    availableTags: [{ name: "тикет" }, { name: "событие" }, { name: "топик" }],
    permissionOverwrites: overwrites(guild, "staff"),
    reason,
  });
  await sleep(400);
  return { channel, created: true };
}

async function dropExtra(guild: Guild, keepIds: string[], ticketParentId: string, voiceParentId: string) {
  const keep = new Set(keepIds);
  const extra = guild.channels.cache.filter((channel) => {
    if (keep.has(channel.id) || channel.isThread()) return false;
    if (channel.parentId === ticketParentId && /^(v-|j-|vip-)/i.test(channel.name)) return false;
    if (
      channel.parentId === voiceParentId &&
      (channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice)
    ) {
      return false;
    }
    return true;
  });
  const ordered = [
    ...extra.filter((channel) => channel.type !== ChannelType.GuildCategory).values(),
    ...extra.filter((channel) => channel.type === ChannelType.GuildCategory).values(),
  ];
  let removed = 0;
  for (const channel of ordered) {
    const ok = await channel
      .delete("Канал вне структуры FOB")
      .then(() => true)
      .catch((error: unknown) => {
        console.error(`[server-structure] не удалился #${channel.name}: ${error instanceof Error ? error.message : error}`);
        return false;
      });
    if (ok) removed += 1;
    await sleep(500);
  }
  return removed;
}

async function allowBot(channel: GuildBasedChannel) {
  if (channel.isThread()) return;
  const botId = channel.guild.client.user?.id;
  if (!botId) return;
  const current = channel.permissionOverwrites.cache.get(botId);
  if (current?.allow.has(PermissionFlagsBits.ViewChannel) && current.allow.has(PermissionFlagsBits.SendMessages) && current.allow.has(PermissionFlagsBits.CreatePublicThreads)) return;
  await channel.permissionOverwrites
    .edit(
      botId,
      {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
        ManageMessages: true,
        CreatePublicThreads: true,
        SendMessagesInThreads: true,
      },
      { reason },
    )
    .catch(() => undefined);
}
