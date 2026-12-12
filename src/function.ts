import type {
  ButtonInteraction,
  ChatInputCommandInteraction,
  StringSelectMenuInteraction,
  Client,
  GuildMember,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from "discord.js";

/** Одна функция бота. Файл лежит в src/functions/<id>.ts, список — в src/modules.ts. */
export type BotFunction = {
  id: string;
  what: string;
  everyMs?: number;
  delayMs?: number;
  start?: (client: Client) => void;
  tick?: (client: Client) => Promise<void>;
  onJoin?: (member: GuildMember) => Promise<void>;
  command?: { name: string; toJSON(): RESTPostAPIChatInputApplicationCommandsJSONBody };
  run?: (interaction: ChatInputCommandInteraction) => Promise<void>;
  button?: (interaction: ButtonInteraction) => Promise<boolean>;
  select?: (interaction: StringSelectMenuInteraction) => Promise<boolean>;
};
