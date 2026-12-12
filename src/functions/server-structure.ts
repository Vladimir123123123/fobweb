import {
  ChannelType,
  PermissionFlagsBits,
  PermissionsBitField,
  type Guild,
  type GuildBasedChannel,
  type OverwriteResolvable,
  type PermissionResolvable,
} from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { staffRoleIds } from "../lib/staff.js";
import { sleep } from "../util.js";

const reason = "Структура сервера FOB";

type Mode = "public" | "readonly" | "staff" | "bot" | "clan" | "clan-chat";
type Kind = ChannelType.GuildCategory | ChannelType.GuildText | ChannelType.GuildVoice | ChannelType.GuildForum;

const see = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AddReactions];
const write = [
  ...see,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.EmbedLinks,
  PermissionFlagsBits.UseExternalEmojis,
  PermissionFlagsBits.CreatePublicThreads,
  PermissionFlagsBits.SendMessagesInThreads,
];
const moderate = [...write, PermissionFlagsBits.ManageMessages, PermissionFlagsBits.ManageThreads];

type Spec = {
  name: string;
  type: Kind;
  parentId?: string;
  envId?: string;
  mode: Mode;
  topic?: string;
  aliases?: string[];
};

function titled(icon: string, name: string) {
  return `${icon}・${name}`;
}

function overwrites(guild: Guild, mode: Mode): OverwriteResolvable[] | undefined {
  if (mode === "public") return undefined;
  const everyone = guild.roles.everyone.id;
  const botId = guild.client.user?.id;
  const bot: OverwriteResolvable | null = botId ? { id: botId, allow: moderate } : null;
  if (mode === "bot") {
    const quiet = [
      PermissionFlagsBits.SendMessages,
      PermissionFlagsBits.ManageMessages,
      PermissionFlagsBits.AddReactions,
      PermissionFlagsBits.CreatePublicThreads,
      PermissionFlagsBits.CreatePrivateThreads,
      PermissionFlagsBits.SendMessagesInThreads,
    ];
    const look = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ReadMessageHistory];
    const rows: OverwriteResolvable[] = [{ id: everyone, allow: look, deny: quiet }];
    for (const id of staffRoleIds()) rows.push({ id, allow: look, deny: quiet });
    if (bot) rows.push(bot);
    return rows;
  }
  if (mode === "readonly") {
    const rows: OverwriteResolvable[] = [
      {
        id: everyone,
        allow: see,
        deny: [
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.CreatePublicThreads,
          PermissionFlagsBits.CreatePrivateThreads,
          PermissionFlagsBits.SendMessagesInThreads,
        ],
      },
    ];
    for (const id of staffRoleIds()) rows.push({ id, allow: write });
    if (bot) rows.push(bot);
    return rows;
  }
  const quiet = [
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.CreatePublicThreads,
    PermissionFlagsBits.CreatePrivateThreads,
    PermissionFlagsBits.SendMessagesInThreads,
  ];
  const rows: OverwriteResolvable[] = [{ id: everyone, deny: [PermissionFlagsBits.ViewChannel] }];
  for (const id of staffRoleIds()) rows.push({ id, allow: moderate });
  if ((mode === "clan" || mode === "clan-chat") && config.roleFob) {
    rows.push(mode === "clan-chat" ? { id: config.roleFob, allow: write } : { id: config.roleFob, allow: see, deny: quiet });
  }
  if (bot) rows.push(bot);
  return rows;
}

function pack(value: PermissionResolvable | readonly bigint[] | null | undefined) {
  if (value == null) return 0n;
  return new PermissionsBitField(value as PermissionResolvable).bitfield;
}

function samePerms(channel: GuildBasedChannel, rows: OverwriteResolvable[]) {
  if (channel.isThread()) return false;
  if (channel.permissionOverwrites.cache.size !== rows.length) return false;
  for (const row of rows) {
    if (typeof row !== "object" || row === null || !("id" in row)) return false;
    const current = channel.permissionOverwrites.cache.get(String(row.id));
    if (!current) return false;
    const allow = pack("allow" in row ? row.allow : undefined);
    const deny = pack("deny" in row ? row.deny : undefined);
    if (current.allow.bitfield !== allow || current.deny.bitfield !== deny) return false;
  }
  return true;
}

function labels(name: string, aliases: string[]) {
  const plain = name.includes("・") ? name.slice(name.indexOf("・") + 1) : "";
  return [...new Set([name, ...aliases, plain].filter(Boolean))];
}

async function locate(guild: Guild, spec: Spec) {
  if (spec.envId) {
    const current = await guild.channels.fetch(spec.envId).catch(() => null);
    if (current && current.type === spec.type) return current;
  }
  const names = labels(spec.name, spec.aliases ?? []).map((item) => item.toLowerCase());
  const matches = [...guild.channels.cache.filter((channel) => channel.type === spec.type && names.includes(channel.name.toLowerCase())).values()];
  matches.sort((a, b) => {
    const byName = names.indexOf(a.name.toLowerCase()) - names.indexOf(b.name.toLowerCase());
    if (byName !== 0) return byName;
    return BigInt(a.id) < BigInt(b.id) ? -1 : 1;
  });
  return matches[0] ?? null;
}

async function fit(channel: GuildBasedChannel, spec: Spec) {
  if (channel.isThread()) return;
  const permissionOverwrites = overwrites(channel.guild, spec.mode) ?? [];
  const parentId = spec.parentId;
  const topic = spec.topic;
  const nameOk = channel.name === spec.name;
  const parentOk = !parentId || channel.parentId === parentId;
  const topicOk = !topic || !("topic" in channel) || channel.topic === topic;
  if (nameOk && parentOk && topicOk && samePerms(channel, permissionOverwrites)) return;

  const base = { name: spec.name, permissionOverwrites, reason };
  if (channel.type === ChannelType.GuildCategory) {
    await channel.edit(base);
  } else if (channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice) {
    await channel.edit({ ...base, parent: parentId ?? null });
  } else if (
    channel.type === ChannelType.GuildText ||
    channel.type === ChannelType.GuildAnnouncement ||
    channel.type === ChannelType.GuildForum
  ) {
    await channel.edit({ ...base, parent: parentId ?? null, topic });
  }
  await sleep(400);
}

async function create(guild: Guild, spec: Spec) {
  const permissionOverwrites = overwrites(guild, spec.mode);
  if (spec.type === ChannelType.GuildForum) {
    return guild.channels.create({
      name: spec.name,
      type: spec.type,
      parent: spec.parentId,
      topic: spec.topic,
      availableTags: [{ name: "тикет" }, { name: "событие" }, { name: "топик" }],
      permissionOverwrites,
      reason,
    });
  }
  if (spec.type === ChannelType.GuildText) {
    return guild.channels.create({
      name: spec.name,
      type: spec.type,
      parent: spec.parentId,
      topic: spec.topic,
      permissionOverwrites,
      reason,
    });
  }
  if (spec.type === ChannelType.GuildVoice) {
    return guild.channels.create({
      name: spec.name,
      type: spec.type,
      parent: spec.parentId,
      permissionOverwrites,
      reason,
    });
  }
  return guild.channels.create({
    name: spec.name,
    type: ChannelType.GuildCategory,
    permissionOverwrites,
    reason,
  });
}

async function place(guild: Guild, spec: Spec) {
  const existing = await locate(guild, spec);
  if (existing) {
    await fit(existing, spec);
    return { channel: existing, created: false };
  }
  const channel = await create(guild, spec);
  await sleep(400);
  return { channel, created: true };
}

const separatorName = "-----------------------------";

function isSeparatorName(name: string) {
  if (name.trim().toLowerCase() === "разделитель") return true;
  return /^[\s\u200b\u200c\u200d\u2060\u2800\u3164\u00a0\ufeff\-–—―─━═▬_~·.]+$/.test(name);
}

async function placeRole(
  guild: Guild,
  name: string,
  color: number,
  envId: string,
  mentionable: boolean,
  aliases: string[] = [],
  hoist = true,
) {
  const names = new Set([name, ...aliases].map((item) => item.toLowerCase()));
  let role = envId ? await guild.roles.fetch(envId).catch(() => null) : null;
  if (!role) role = guild.roles.cache.find((item) => !item.managed && names.has(item.name.toLowerCase())) ?? null;
  if (!role) {
    role = await guild.roles.create({ name, color, hoist, mentionable, permissions: [], reason });
    await sleep(400);
    return { role, created: true };
  }
  if (role.name !== name || role.color !== color || role.hoist !== hoist || role.mentionable !== mentionable) {
    await role.edit({ name, color, hoist, mentionable, reason }).catch((error: unknown) => {
      console.error(`[server-structure] роль ${role?.name}: ${error instanceof Error ? error.message : error}`);
    });
    await sleep(300);
  }
  return { role, created: false };
}

async function separators(guild: Guild) {
  const found = [...guild.roles.cache.filter((role) => !role.managed && isSeparatorName(role.name)).values()].sort((a, b) => b.position - a.position);
  while (found.length < 2) {
    const role = await guild.roles.create({
      name: separatorName,
      color: 0,
      hoist: false,
      mentionable: false,
      permissions: [],
      reason,
    });
    found.push(role);
    await sleep(400);
  }
  const keep = found.slice(0, 2);
  for (const role of keep) {
    if (role.name !== separatorName || role.color !== 0 || role.hoist || role.mentionable || role.permissions.bitfield !== 0n) {
      await role.edit({ name: separatorName, color: 0, hoist: false, mentionable: false, permissions: [], reason }).catch((error: unknown) => {
        console.error(`[server-structure] разделитель: ${error instanceof Error ? error.message : error}`);
      });
      await sleep(300);
    }
  }
  for (const extra of found.slice(2)) {
    await extra.delete("Лишний разделитель").catch((error: unknown) => {
      console.error(`[server-structure] разделитель: ${error instanceof Error ? error.message : error}`);
    });
    await sleep(400);
  }
  return keep;
}

async function fold(guild: Guild, canonicalId: string, names: string[]) {
  const wanted = new Set(names.map((item) => item.toLowerCase()));
  for (const role of [...guild.roles.cache.values()]) {
    if (role.managed || role.id === canonicalId || !wanted.has(role.name.toLowerCase())) continue;
    for (const member of role.members.values()) {
      if (member.user.bot || member.roles.cache.has(canonicalId)) continue;
      await member.roles.add(canonicalId, "Перенос со старой роли").catch(() => undefined);
      await sleep(300);
    }
  }
}

async function dropExtraRoles(guild: Guild, keep: ReadonlySet<string>) {
  const roles = [...guild.roles.cache.values()].sort((a, b) => a.position - b.position);
  for (const role of roles) {
    if (keep.has(role.id) || role.managed || role.id === guild.roles.everyone.id) continue;
    const removed = await role.delete("Роли нет в сетке FOB").then(() => true).catch((error: unknown) => {
      console.error(`[server-structure] не удалилась роль ${role.name}: ${error instanceof Error ? error.message : error}`);
      return false;
    });
    if (removed) await sleep(500);
  }
}

export const serverStructure: BotFunction = {
  id: "server-structure",
  what: "Собирает разделы в порядке Информация, Общение, Голосовой, Рейтинг, Клановый, Служебный и сетку ролей. Все роли вне сетки удаляет. Роли интеграций и Server Booster Discord не даёт удалить.",
  async tick(client) {
    const guild = await client.guilds.fetch(config.guildId);
    await guild.roles.fetch();
    await guild.channels.fetch();
    let created = 0;

    const current = guild.roles.cache.find(
      (role) =>
        !role.managed &&
        (role.name.toLowerCase() === "наш сервер" || role.name.toLowerCase() === "сервера" || /^\d+\s\|/.test(role.name)),
    );
    const server = await placeRole(guild, "НАШ СЕРВЕР", 0xffffff, current?.id ?? "", false);
    const admin = await placeRole(guild, "Администрация", 0xe74c3c, config.roleAdmin, true, ["Администратор"]);
    const senior = await placeRole(guild, "Старший Модератор", 0xe67e22, config.roleSeniorMod, true);
    const moderator = await placeRole(guild, "Модератор", 0xf39c12, config.roleMod, true);
    const trainee = await placeRole(guild, "Стажер", 0x95a5a6, config.roleTrainee, true, ["Стажёр"]);
    const staff = await placeRole(guild, "Персонал", 0x5865f2, config.ticketStaffRoleId, true);
    const vip = await placeRole(guild, "VIP", 0xf1c40f, config.roleClanVip, false, ["Клановый VIP"]);
    const friends = await placeRole(guild, "Друзья сообщества", 0xeb459e, config.roleFriends, false);
    const seed = await placeRole(guild, "Сид", 0x1abc9c, config.roleSeed, false, ["seed", "Seed", "Сидер"]);
    const verified = await placeRole(guild, "Верифицированный", 0x57f287, config.roleVerified, false, ["Верефицированный"]);
    const fob = await placeRole(guild, "FOB", 0xe67e22, config.roleFob, false, [], false);
    const guest = await placeRole(guild, "Гость", 0x99aab5, config.roleGuest, false);
    const [separatorTop, separatorBottom] = await separators(guild);
    config.roleAdmin = admin.role.id;
    config.roleSeniorMod = senior.role.id;
    config.roleMod = moderator.role.id;
    config.roleTrainee = trainee.role.id;
    config.ticketStaffRoleId = staff.role.id;
    config.roleClanVip = vip.role.id;
    config.roleFriends = friends.role.id;
    config.roleSeed = seed.role.id;
    config.roleVerified = verified.role.id;
    config.roleFob = fob.role.id;
    config.roleRoster = verified.role.id;
    config.roleGuest = guest.role.id;
    config.roleSeparatorTop = separatorTop.id;
    config.roleSeparatorBottom = separatorBottom.id;
    config.roleVeteran = "";
    const ladder = [server.role, admin.role, senior.role, moderator.role, trainee.role, separatorTop, staff.role, vip.role, friends.role, seed.role, separatorBottom, fob.role, verified.role, guest.role];
    const ceiling = guild.members.me?.roles.highest.position ?? ladder.length + 1;
    await guild.roles
      .setPositions(ladder.map((role, index) => ({ role: role.id, position: Math.max(1, ceiling - 1 - index) })))
      .catch((error: unknown) => {
        console.error(`[server-structure] порядок ролей: ${error instanceof Error ? error.message : error}`);
      });
    await guild.members.fetch().catch(() => null);
    const me = guild.members.me ?? (await guild.members.fetchMe().catch(() => null));
    if (me && !me.roles.cache.has(server.role.id)) {
      await me.roles.add(server.role, "Статус игрового сервера").catch((error: unknown) => {
        console.error(`[server-structure] роль бота: ${error instanceof Error ? error.message : error}`);
      });
    }
    for (const member of server.role.members.values()) {
      if (member.id === me?.id) continue;
      await member.roles.remove(server.role, "Роль «НАШ СЕРВЕР» только у бота").catch(() => undefined);
      await sleep(300);
    }
    await fold(guild, admin.role.id, ["Администрация", "Администратор"]);
    await fold(guild, trainee.role.id, ["Стажер", "Стажёр"]);
    await fold(guild, vip.role.id, ["VIP", "Клановый VIP"]);
    await fold(guild, seed.role.id, ["Сид", "seed", "Seed", "Сидер"]);
    await fold(guild, verified.role.id, ["Верифицированный", "Верефицированный", "Состав"]);
    await dropExtraRoles(guild, new Set(ladder.map((role) => role.id)));
    created += [server, admin, senior, moderator, trainee, staff, vip, friends, seed, fob, verified, guest].filter((item) => item.created).length;

    const info = await place(guild, {
      name: "Информация",
      type: ChannelType.GuildCategory,
      mode: "readonly",
      aliases: ["📌・Информация", "📌・Инфо", "Инфо"],
    });
    const talk = await place(guild, {
      name: "Общение",
      type: ChannelType.GuildCategory,
      mode: "public",
      aliases: ["💬・Общение", "Общения"],
    });
    const voice = await place(guild, {
      name: "Голосовой",
      type: ChannelType.GuildCategory,
      mode: "public",
      aliases: ["🔊・Голосовые комнаты", "🔊・Голос", "Голос", "Голосовые", "Голосовые комнаты"],
    });
    const rating = await place(guild, {
      name: "Рейтинг",
      type: ChannelType.GuildCategory,
      mode: "readonly",
      aliases: ["🏆・Рейтинги", "🏆・Рейтинг", "Рейтинги"],
    });
    const clanRoom = await place(guild, {
      name: "Клановый",
      type: ChannelType.GuildCategory,
      mode: "clan",
      aliases: ["⚔️・Клановый раздел", "⚔️・Клан", "Клан", "НАШ", "Клановый раздел"],
    });
    const service = await place(guild, {
      name: "Служебный",
      type: ChannelType.GuildCategory,
      mode: "staff",
      aliases: ["🔒・Служебный раздел", "🛡️・Менеджмент", "Менеджмент", "Служебный раздел"],
    });
    const categories = [info, talk, voice, rating, clanRoom, service];
    created += categories.filter((item) => item.created).length;

    const rules = await text(
      guild,
      titled("📜", "правила"),
      info.channel.id,
      config.rulesChannelId,
      "bot",
      "Правила сообщества WARDOGS. Текст публикует бот, менять его нельзя.",
    );
    const news = await text(guild, titled("📰", "новости"), info.channel.id, "", "readonly", "Новости сервера. Пишет персонал.");
    const verify = await text(
      guild,
      titled("✅", "верификация"),
      info.channel.id,
      config.verifyChannelId,
      "readonly",
      "Тикет верификации: Steam для рейтинга и роли сида.",
    );
    const join = await text(
      guild,
      titled("📝", "вступление"),
      clanRoom.channel.id,
      config.joinChannelId,
      "readonly",
      "Тикет на вступление в клан НАШ. Этот канал виден всем. Календарь, мероприятия и чат клана видны тем, у кого в нике есть [FOB].",
    );
    const general = await text(guild, titled("💬", "общий"), talk.channel.id, "", "public", "Общий чат сервера.");
    const party = await text(guild, titled("🎮", "поиск-пати"), talk.channel.id, "", "public", "Сбор пати.");
    const media = await text(guild, titled("🖼️", "медиа"), talk.channel.id, "", "public", "Скриншоты и клипы.");
    const elo = await text(guild, titled("🏅", "рейтинг-elo"), rating.channel.id, config.eloChannelId, "readonly", "Топ ELO. Пишет бот.");
    const seedBoardChannel = await text(guild, titled("🌱", "рейтинг-сид"), rating.channel.id, config.seedChannelId, "readonly", "Топ сида за сегодня. Пишет бот.");
    const clans = await text(
      guild,
      titled("🏰", "топ-кланов"),
      rating.channel.id,
      config.clanChannelId,
      "readonly",
      "Кланы на игровом сервере и сколько в каждом игроков.",
    );
    const calendar = await text(
      guild,
      titled("📅", "календарь"),
      clanRoom.channel.id,
      config.calendarChannelId,
      "clan",
      "Ближайшие мероприятия. Видят те, у кого в нике есть [FOB]. Пишет бот.",
    );
    const meetups = await text(
      guild,
      titled("🎉", "мероприятия"),
      clanRoom.channel.id,
      config.eventsChannelId,
      "clan",
      "Запись на мероприятия клана. До 3 специальностей. Видят те, у кого в нике есть [FOB].",
    );
    const clanChat = await text(
      guild,
      titled("💬", "наш-чат"),
      clanRoom.channel.id,
      config.clanChatChannelId,
      "clan-chat",
      "Чат клана. Пишут те, у кого в нике есть [FOB].",
    );
    const control = await text(
      guild,
      titled("⚙️", "управление"),
      service.channel.id,
      config.controlChannelId,
      "staff",
      "Кнопки персонала: пересборка сервера, доски, матчи и состояние бота.",
    );
    const archive = await place(guild, {
      name: titled("🗄️", "архив-тикетов"),
      type: ChannelType.GuildForum,
      parentId: service.channel.id,
      envId: config.archiveForumId,
      mode: "staff",
      topic: "Закрытые тикеты. В посте переписка по времени.",
      aliases: ["архив", "🗄️・архив", "архив-тикетов"],
    });

    const rooms = [rules, news, verify, join, general, party, media, elo, seedBoardChannel, clans, calendar, meetups, clanChat, control, archive];
    created += rooms.filter((item) => item.created).length;

    const maker = await place(guild, {
      name: titled("🔊", "Создать канал"),
      type: ChannelType.GuildVoice,
      parentId: voice.channel.id,
      mode: "public",
      aliases: ["Создать канал", "Создать комнату", "🔊・Создать комнату", "🔊・Создать канал"],
    });
    created += Number(maker.created);

    config.ticketCategoryId = service.channel.id;
    config.voiceCategoryId = voice.channel.id;
    config.voiceHubId = maker.channel.id;
    config.logChannelId = "";
    config.managementChannelId = "";
    config.rosterChannelId = "";
    config.questChannelId = "";
    config.rulesChannelId = rules.channel.id;
    config.verifyChannelId = verify.channel.id;
    config.joinChannelId = join.channel.id;
    config.eloChannelId = elo.channel.id;
    config.seedChannelId = seedBoardChannel.channel.id;
    config.clanChannelId = clans.channel.id;
    config.clanRulesChannelId = "";
    config.charterChannelId = "";
    config.calendarChannelId = calendar.channel.id;
    config.eventsChannelId = meetups.channel.id;
    config.clanChatChannelId = clanChat.channel.id;
    config.archiveForumId = archive.channel.id;
    config.controlChannelId = control.channel.id;

    const kept = [...categories.map((item) => item.channel.id), ...rooms.map((item) => item.channel.id), maker.channel.id];
    await shelter(guild, voice.channel.id, service.channel.id, new Set(kept));
    const removed = await dropExtra(guild, kept, service.channel.id);
    await arrange(guild, [
      [info.channel, [rules.channel, news.channel, verify.channel]],
      [talk.channel, [general.channel, party.channel, media.channel]],
      [voice.channel, [maker.channel]],
      [rating.channel, [elo.channel, seedBoardChannel.channel, clans.channel]],
      [clanRoom.channel, [join.channel, calendar.channel, meetups.channel, clanChat.channel]],
      [service.channel, [control.channel, archive.channel]],
    ]);

    console.log(`[server-structure] структура на месте, создано новых объектов: ${created}, удалено лишних каналов: ${removed}`);
  },
};

function text(guild: Guild, name: string, parentId: string, envId: string, mode: Mode, topic: string, aliases: string[] = []) {
  const plain = name.includes("・") ? name.slice(name.indexOf("・") + 1) : "";
  return place(guild, { name, type: ChannelType.GuildText, parentId, envId, mode, topic, aliases: [...aliases, plain].filter(Boolean) });
}

async function shelter(guild: Guild, voiceId: string, staffId: string, keep: Set<string>) {
  for (const channel of [...guild.channels.cache.values()]) {
    if (channel.isThread() || keep.has(channel.id)) continue;
    const voiceLike = channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice;
    const ticket = channel.type === ChannelType.GuildText && /^(v-|j-|vip-)/i.test(channel.name);
    if (!voiceLike && !ticket) continue;
    const target = voiceLike ? voiceId : staffId;
    if (channel.parentId === target) continue;
    const moved = await channel
      .setParent(target, { lockPermissions: false, reason })
      .then(() => true)
      .catch((error: unknown) => {
        console.error(`[server-structure] не перенёс #${channel.name}: ${error instanceof Error ? error.message : error}`);
        return false;
      });
    if (moved) await sleep(400);
  }
}

async function dropExtra(guild: Guild, keepIds: string[], ticketParentId: string) {
  const keep = new Set(keepIds);
  const extra = guild.channels.cache.filter((channel) => {
    if (keep.has(channel.id) || channel.isThread()) return false;
    if (channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice) {
      const name = channel.name.toLowerCase();
      return name === "🎧・лобби" || name === "лобби" || name === "🔊・создать комнату" || name === "создать комнату" || name === "🔊・создать канал" || name === "создать канал";
    }
    if (channel.parentId === ticketParentId && /^(v-|j-|vip-)/i.test(channel.name)) return false;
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

async function arrange(guild: Guild, groups: [GuildBasedChannel, GuildBasedChannel[]][]) {
  await guild.channels
    .setPositions(groups.map(([category], index) => ({ channel: category.id, position: index, lockPermissions: false })))
    .catch((error: unknown) => {
      console.error(`[server-structure] порядок разделов: ${error instanceof Error ? error.message : error}`);
    });
  for (const [category, channels] of groups) {
    if (!channels.length) continue;
    await guild.channels
      .setPositions(
        channels.map((channel, child) => ({
          channel: channel.id,
          position: child,
          parent: category.id,
          lockPermissions: false,
        })),
      )
      .catch((error: unknown) => {
        console.error(`[server-structure] порядок в «${category.name}»: ${error instanceof Error ? error.message : error}`);
      });
    await sleep(400);
  }
}
