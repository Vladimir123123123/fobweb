import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type State = {
  nicks: Record<string, string | null>;
  clanUntil: Record<string, string>;
  veteranUntil: Record<string, string>;
};

const file = path.join(process.cwd(), "data", "state.json");

function blank(): State {
  return { nicks: {}, clanUntil: {}, veteranUntil: {} };
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function load(): Promise<State> {
  try {
    const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<State>;
    return {
      nicks: parsed.nicks ?? {},
      clanUntil: parsed.clanUntil ?? {},
      veteranUntil: parsed.veteranUntil ?? {},
    };
  } catch {
    return blank();
  }
}

export function readState() {
  return enqueue(load);
}

export function changeState(mutate: (state: State) => void) {
  return enqueue(async () => {
    await mkdir(path.dirname(file), { recursive: true });
    const state = await load();
    mutate(state);
    await writeFile(file, JSON.stringify(state, null, 2));
    return state;
  });
}
