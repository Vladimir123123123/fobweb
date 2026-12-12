import { ActionRowBuilder, ButtonBuilder, ButtonStyle, type Client } from "discord.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";
import { sleep } from "../util.js";

type LinkRequest = { steamId: string; discordId: string; persona: string };

async function deliverLink(client: Client, row: LinkRequest) {
  const user = await client.users.fetch(row.discordId).catch(() => null);
  if (!user) {
    await site("POST", "/api/bot/discord-links", {
      action: "fail",
      steamId: row.steamId,
      discordId: row.discordId,
      detail: "unknown_user",
    });
    return;
  }
  const rowButtons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("fob:link:yes").setLabel("Подтвердить").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("fob:link:no").setLabel("Это не я").setStyle(ButtonStyle.Secondary),
  );
  try {
    await user.send({
      content: [
        `На сайте FOB ждут подтверждение, что этот Discord принадлежит Steam-аккаунту **${row.persona}**.`,
        "Подтвердить — привязка сохранится. Это не я — заявка отклонится.",
      ].join("\n"),
      components: [rowButtons],
    });
  } catch {
    await site("POST", "/api/bot/discord-links", {
      action: "fail",
      steamId: row.steamId,
      discordId: row.discordId,
      detail: "closed_dm",
    });
    return;
  }
  await site("POST", "/api/bot/discord-links", {
    action: "dm",
    steamId: row.steamId,
    discordId: row.discordId,
  });
}

export const linkRequest: BotFunction = {
  id: "link-request",
  what: "Заявка с сайта: бот пишет в личку и просит подтвердить Steam.",
  everyMs: 20_000,
  delayMs: 2_000,
  async tick(client) {
    const { status, data } = await site<{ requests?: LinkRequest[] }>("GET", "/api/bot/discord-links");
    if (rejected("links", status) || status >= 400) return;
    for (const row of data?.requests ?? []) {
      await deliverLink(client, row);
      await sleep(400);
    }
  },
};
