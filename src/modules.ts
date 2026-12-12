import { MessageFlags, REST, Routes, type Client } from "discord.js";
import { config } from "./config.js";
import { openDatabase } from "./lib/db.js";
import type { BotFunction } from "./function.js";
import { archiveTopic } from "./functions/archive-topic.js";
import { balance } from "./functions/balance.js";
import { botControl } from "./functions/bot-control.js";
import { calendarFeed } from "./functions/calendar-feed.js";
import { eloBoard } from "./functions/elo-board.js";
import { eloHistory } from "./functions/elo-history.js";
import { eloSync } from "./functions/elo-sync.js";
import { eventCreate } from "./functions/event-create.js";
import { eventRemind } from "./functions/event-remind.js";
import { eventSignup } from "./functions/event-signup.js";
import { fobRole } from "./functions/fob-role.js";
import { guestRole } from "./functions/guest-role.js";
import { joinClose } from "./functions/join-close.js";
import { joinPanel } from "./functions/join-panel.js";
import { linkButton } from "./functions/link-button.js";
import { linkRequest } from "./functions/link-request.js";
import { nickJoin } from "./functions/nick-join.js";
import { nickQueue } from "./functions/nick-queue.js";
import { pointsFlush } from "./functions/points-flush.js";
import { pointsMessage } from "./functions/points-message.js";
import { pointsTag } from "./functions/points-tag.js";
import { pointsVoice } from "./functions/points-voice.js";
import { questAlert } from "./functions/quest-alert.js";
import { questList } from "./functions/quest-list.js";
import { questStart } from "./functions/quest-start.js";
import { ratingsFeed } from "./functions/ratings-feed.js";
import { rosterFeed } from "./functions/roster-feed.js";
import { rulesEmbed } from "./functions/rules-embed.js";
import { roleGrant } from "./functions/role-grant.js";
import { roleJoin } from "./functions/role-join.js";
import { roleRevoke } from "./functions/role-revoke.js";
import { roleSync } from "./functions/role-sync.js";
import { seedBoard } from "./functions/seed-board.js";
import { seedWatch } from "./functions/seed-watch.js";
import { serverStatus } from "./functions/server-status.js";
import { serverStructure } from "./functions/server-structure.js";
import { steamLink } from "./functions/steam-link.js";
import { ticketClose } from "./functions/ticket-close.js";
import { ticketOpen } from "./functions/ticket-open.js";
import { verifyClose } from "./functions/verify-close.js";
import { verifyMessage } from "./functions/verify-message.js";
import { verifyPanel } from "./functions/verify-panel.js";
import { voiceRooms } from "./functions/voice-rooms.js";
import { every } from "./util.js";

/** Что делает бот. Один пункт — один файл в src/functions. Сайт оставлен для покупки VIP. */
const VIP = new Set(["ticket-open", "ticket-close", "role-grant", "role-revoke", "role-sync", "role-join"]);
const RETIRED = new Set([
  "link-request",
  "link-button",
  "nick-queue",
  "nick-join",
  "points-message",
  "points-voice",
  "points-flush",
  "points-tag",
  "quest-list",
  "quest-start",
  "quest-alert",
  "balance",
]);

function active(id: string) {
  if (RETIRED.has(id)) return false;
  if (VIP.has(id) && !config.botKey) return false;
  return true;
}

export const functions: BotFunction[] = [
  serverStructure,
  rulesEmbed,
  serverStatus,
  guestRole,
  fobRole,
  botControl,
  voiceRooms,
  seedWatch,
  seedBoard,
  steamLink,
  eloSync,
  eloHistory,
  eloBoard,
  verifyPanel,
  verifyMessage,
  verifyClose,
  ratingsFeed,
  rosterFeed,
  calendarFeed,
  joinPanel,
  joinClose,
  eventCreate,
  eventSignup,
  eventRemind,
  archiveTopic,
  linkRequest,
  linkButton,
  nickQueue,
  nickJoin,
  roleGrant,
  roleRevoke,
  roleSync,
  roleJoin,
  pointsMessage,
  pointsVoice,
  pointsFlush,
  pointsTag,
  questList,
  questStart,
  questAlert,
  balance,
  ticketOpen,
  ticketClose,
];

export function attach(client: Client) {
  for (const item of functions) {
    if (active(item.id)) item.start?.(client);
  }
  client.on("interactionCreate", async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        const item = functions.find((entry) => entry.command?.name === interaction.commandName);
        if (!item?.run) return;
        if (RETIRED.has(item.id)) {
          await interaction.reply({
            content: "Сайт оставлен для покупки VIP. Рейтинг — /elo, сид — /seed. Steam привязывается тикетом в канале «✅・верификация».",
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        if (interaction.guildId && interaction.guildId !== config.guildId) {
          await interaction.reply({ content: "Команды бота работают на сервере FOB.", flags: MessageFlags.Ephemeral });
          return;
        }
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        await item.run(interaction);
        return;
      }
      if (interaction.isButton()) {
        for (const item of functions) {
          if (await item.button?.(interaction)) return;
        }
      }
      if (interaction.isStringSelectMenu()) {
        for (const item of functions) {
          if (await item.select?.(interaction)) return;
        }
      }
    } catch (error) {
      console.error(`[interaction] ${error instanceof Error ? error.message : error}`);
      if (!interaction.isRepliable()) return;
      const payload = { content: "Не вышло. Попробуйте ещё раз.", flags: 64 as const };
      if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => undefined);
      else await interaction.reply(payload).catch(() => undefined);
    }
  });
  client.on("guildMemberAdd", (member) => {
    if (member.guild.id !== config.guildId) return;
    for (const item of functions) {
      if (active(item.id)) void item.onJoin?.(member);
    }
  });
}

export async function boot(client: Client) {
  try {
    await openDatabase();
  } catch (error) {
    console.error(`[db] ${error instanceof Error ? error.message : error}`);
    return;
  }
  const structure = functions.find((item) => item.id === "server-structure");
  if (structure?.tick) {
    try {
      await structure.tick(client);
    } catch (error) {
      console.error(`[server-structure] ${error instanceof Error ? error.message : error}`);
    }
  }
  const rules = functions.find((item) => item.id === "rules-embed");
  if (rules?.tick && active(rules.id)) {
    try {
      await rules.tick(client);
    } catch (error) {
      console.error(`[rules-embed] ${error instanceof Error ? error.message : error}`);
    }
  }
  void registerCommands().catch((error: unknown) => {
    console.error(`[commands] ${error instanceof Error ? error.message : error}`);
  });
  for (const item of functions) {
    if (!item.tick || !item.everyMs || !active(item.id)) continue;
    every(item.everyMs, item.id, () => item.tick!(client), item.delayMs ?? 0);
  }
}

async function registerCommands() {
  const body = functions.flatMap((item) => (item.command ? [item.command.toJSON()] : []));
  const rest = new REST({ version: "10" }).setToken(config.token);
  const route = Routes.applicationGuildCommands(config.clientId, config.guildId);
  try {
    await rest.put(route, { body });
  } catch (error) {
    console.error(`[commands] локализованные имена не приняты: ${error instanceof Error ? error.message : error}`);
    await rest.put(route, { body: body.map(stripLocales) });
  }
}

function stripLocales(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripLocales);
  if (!value || typeof value !== "object") return value;
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key.endsWith("_localizations")) continue;
    output[key] = stripLocales(item);
  }
  return output;
}
