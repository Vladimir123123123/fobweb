/** Жёстко выровнять Lonestar/Valkyra до ±1 и увести Manticore. */
import fs from "fs";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
);

const host = env.GAME_SERVER_HOST;
const port = env.GAME_SERVER_RCON_PORT || "31489";
const pass = env.GAME_SERVER_RCON_PASSWORD;
const headers = {
  Authorization: `Bearer ${pass}`,
  Accept: "application/json",
  "Content-Type": "application/json",
  "User-Agent": "FOB-force",
};

async function api(method, path, body) {
  const response = await fetch(`http://${host}:${port}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const json = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, json };
}

const NOTICE = "FOB: переведены на {team} ради баланса. Назад нельзя — 1× вернём, 2× кик.";

function countsOf(players) {
  const counts = { Lonestar: 0, Valkyra: 0, Manticore: 0, White: 0, other: 0 };
  for (const player of players) {
    const faction = String(player.faction || "").trim() || "other";
    if (faction in counts) counts[faction] += 1;
    else counts.other += 1;
  }
  return counts;
}

let players = (await api("GET", "/v1/players")).json?.players || [];
let counts = countsOf(players);
console.log("before", counts, "n", players.length);

const moved = [];

// 1) Manticore → weaker playable
for (const player of [...players].filter((row) => row.faction === "Manticore")) {
  const home = counts.Lonestar <= counts.Valkyra ? "Lonestar" : "Valkyra";
  const sent = await api("PATCH", `/v1/players/${player.steamId}`, { faction: home });
  if (!sent.ok) {
    console.log("fail side", player.name, sent.status);
    break;
  }
  await api("POST", `/v1/players/${player.steamId}/message`, {
    message: NOTICE.replace("{team}", home),
  }).catch(() => undefined);
  moved.push({ name: player.name, from: "Manticore", to: home });
  counts.Manticore -= 1;
  counts[home] += 1;
}

players = (await api("GET", "/v1/players")).json?.players || [];
counts = countsOf(players);

// 2) Equalize until ±1
while (Math.abs(counts.Lonestar - counts.Valkyra) > 1) {
  const heavy = counts.Lonestar > counts.Valkyra ? "Lonestar" : "Valkyra";
  const light = heavy === "Lonestar" ? "Valkyra" : "Lonestar";
  const pool = players
    .filter((row) => row.faction === heavy)
    .sort((left, right) => (
      (Number(right.deaths) || 0) - (Number(left.deaths) || 0)
      || (Number(left.cash) || 0) - (Number(right.cash) || 0)
      || String(left.steamId).localeCompare(String(right.steamId))
    ));
  const pick = pool[0];
  if (!pick) {
    console.log("no pool on", heavy);
    break;
  }
  const sent = await api("PATCH", `/v1/players/${pick.steamId}`, { faction: light });
  if (!sent.ok) {
    console.log("fail count", pick.name, sent.status);
    break;
  }
  await api("POST", `/v1/players/${pick.steamId}/message`, {
    message: NOTICE.replace("{team}", light),
  }).catch(() => undefined);
  moved.push({ name: pick.name, from: heavy, to: light });
  counts[heavy] -= 1;
  counts[light] += 1;
  players = players.map((row) => (
    row.steamId === pick.steamId ? { ...row, faction: light } : row
  ));
}

players = (await api("GET", "/v1/players")).json?.players || [];
console.log("after", countsOf(players), "moved", moved.length);
console.log(moved.map((row) => `${row.name}: ${row.from}→${row.to}`).join("\n"));
