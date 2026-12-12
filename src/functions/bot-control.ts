import { ActionRowBuilder, ButtonBuilder, ButtonStyle, type ButtonInteraction, type Client } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { usingMysql } from "../lib/db.js";
import { readServer } from "../lib/game-server.js";
import { nightwatchReady } from "../lib/nightwatch.js";
import { changeGame, readGame } from "../lib/records.js";
import { isStaff } from "../lib/staff.js";
import { calendarFeed } from "./calendar-feed.js";
import { eloSync } from "./elo-sync.js";
import { ratingsFeed } from "./ratings-feed.js";
import { rulesEmbed } from "./rules-embed.js";
import { serverStructure } from "./server-structure.js";

const running = new Set<string>();

function panelText() {
  return [
    "Управление ботом. Кнопки нажимает роль «Персонал».",
    "**Пересобрать сервер** — заново собирает разделы и удаляет каналы, которых в структуре нет.",
    "**Обновить доски** — сразу переписывает рейтинг ELO, сид, топ кланов и календарь.",
    "**Подтянуть матчи** — считает новые матчи верифицированных игроков.",
    "**Состояние** — база, Nightwatch, онлайн сервера и открытые тикеты.",
  ].join("\n");
}

function buttons() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("fob:control:rebuild").setLabel("Пересобрать сервер").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("fob:control:boards").setLabel("Обновить доски").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("fob:control:matches").setLabel("Подтянуть матчи").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("fob:control:status").setLabel("Состояние").setStyle(ButtonStyle.Secondary),
  );
}

async function ensurePanel(client: Client) {
  if (!config.controlChannelId) return;
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(config.controlChannelId).catch(() => null) : null;
  if (!channel?.isTextBased() || channel.isDMBased()) return;
  const data = await readGame();
  const text = panelText();
  const row = buttons();
  if (data.boards.control) {
    const existing = await channel.messages.fetch(data.boards.control).catch(() => null);
    if (existing) {
      if (existing.content !== text || existing.components.length === 0) {
        await existing.edit({ content: text, components: [row] }).catch(() => undefined);
      }
      return;
    }
  }
  const message = await channel.send({ content: text, components: [row] });
  await changeGame((draft) => {
    draft.boards.control = message.id;
  });
}

async function statusText() {
  const [data, snap] = await Promise.all([readGame(), readServer()]);
  const online = snap ? `${snap.online}${snap.max ? `/${snap.max}` : ""}` : "нет ответа";
  const channels = [
    ["правила", config.rulesChannelId],
    ["верификация", config.verifyChannelId],
    ["рейтинг ELO", config.eloChannelId],
    ["сид", config.seedChannelId],
    ["топ кланов", config.clanChannelId],
    ["календарь", config.calendarChannelId],
    ["архив тикетов", config.archiveForumId],
    ["управление", config.controlChannelId],
  ]
    .filter(([, id]) => !id)
    .map(([name]) => name);
  return [
    `База: ${usingMysql() ? "MySQL" : "файл data/game.json"}.`,
    `Nightwatch: ${nightwatchReady() ? "ключ есть" : "ключ не задан"}.`,
    `Игровой сервер: ${online}.`,
    `Открытых верификаций: ${Object.keys(data.tickets).length}. Заявок в клан: ${Object.keys(data.joins).length}.`,
    channels.length ? `Не заданы каналы: ${channels.join(", ")}.` : "Служебные каналы на месте.",
  ].join("\n");
}

async function runAction(interaction: ButtonInteraction, action: string) {
  if (action === "status") {
    await interaction.editReply(await statusText());
    return;
  }
  if (running.has(action)) {
    await interaction.editReply("Это действие уже выполняется.");
    return;
  }
  running.add(action);
  try {
    if (action === "rebuild") {
      await serverStructure.tick?.(interaction.client);
      await rulesEmbed.tick?.(interaction.client);
      await ensurePanel(interaction.client);
      await interaction.editReply("Сервер пересобран.");
      return;
    }
    if (action === "boards") {
      await ratingsFeed.tick?.(interaction.client);
      await calendarFeed.tick?.(interaction.client);
      await interaction.editReply("Доски рейтинга, сида, кланов и календарь обновлены.");
      return;
    }
    if (action === "matches") {
      await eloSync.tick?.(interaction.client);
      await interaction.editReply("Новые матчи проверены. Уже зачтённые второй раз не считаются.");
      return;
    }
    await interaction.editReply("Такой кнопки нет.");
  } finally {
    running.delete(action);
  }
}

export const botControl: BotFunction = {
  id: "bot-control",
  what: "Кнопки в канале «управление»: пересобрать сервер, обновить доски, подтянуть матчи и показать состояние.",
  everyMs: 10 * 60_000,
  delayMs: 8_000,
  async tick(client) {
    await ensurePanel(client);
  },
  async button(interaction) {
    if (!interaction.customId.startsWith("fob:control:")) return false;
    if (!isStaff(interaction)) {
      await interaction.reply({ content: "Кнопки управления нажимает роль «Персонал».", flags: 64 });
      return true;
    }
    const action = interaction.customId.slice("fob:control:".length);
    await interaction.deferReply({ flags: 64 });
    try {
      await runAction(interaction, action);
    } catch (error) {
      const text = error instanceof Error ? error.message : "Не вышло.";
      await interaction.editReply(`Не вышло: ${text}`.slice(0, 1800)).catch(() => undefined);
    }
    return true;
  },
};
