import { ActivityType, Client, GatewayIntentBits, Partials } from "discord.js";
import { config } from "./config.js";
import { attach, boot } from "./modules.js";

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel],
});

attach(client);

let started = false;
client.once("clientReady", (ready) => {
  if (started) return;
  started = true;
  console.log(`FOB bot вошёл как ${ready.user.tag}`);
  ready.user.setActivity("fob-wd.ru", { type: ActivityType.Watching });
  boot(ready);
});

client.on("error", (error) => console.error(`[discord] ${error.message}`));

await client.login(config.token);
