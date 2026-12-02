type Box<T> = {
  has: boolean;
  value?: T;
  freshUntil: number;
  staleUntil: number;
  inflight?: Promise<T>;
};

/** Память процесса: свежий ответ сразу, протухший отдаём и обновляем в фоне. */
export function createSwr<T>(freshMs: number, staleMs: number, max = 100) {
  const store = new Map<string, Box<T>>();

  function remember(key: string, box: Box<T>) {
    store.delete(key);
    store.set(key, box);
    while (store.size > max) {
      const oldest = store.keys().next().value;
      if (oldest === undefined) break;
      store.delete(oldest);
    }
  }

  async function get(key: string, load: () => Promise<T>): Promise<{ value: T; swr: "hit" | "stale" | "miss" }> {
    const now = Date.now();
    const box = store.get(key);
    if (box?.has && box.freshUntil > now) return { value: box.value as T, swr: "hit" };
    if (box?.has && box.staleUntil > now) {
      if (!box.inflight) {
        const current = box;
        current.inflight = load()
          .then((value) => {
            remember(key, { has: true, value, freshUntil: Date.now() + freshMs, staleUntil: Date.now() + freshMs + staleMs });
            return value;
          })
          .catch(() => current.value as T)
          .finally(() => {
            const saved = store.get(key);
            if (saved) saved.inflight = undefined;
          });
      }
      return { value: box.value as T, swr: "stale" };
    }
    if (box?.inflight) return { value: await box.inflight, swr: "miss" };

    const pending = load().then((value) => {
      remember(key, { has: true, value, freshUntil: Date.now() + freshMs, staleUntil: Date.now() + freshMs + staleMs });
      return value;
    });
    remember(key, { has: false, freshUntil: 0, staleUntil: 0, inflight: pending });
    try {
      const value = await pending;
      const saved = store.get(key);
      if (saved) saved.inflight = undefined;
      return { value, swr: "miss" };
    } catch (error) {
      const saved = store.get(key);
      if (saved?.inflight === pending) store.delete(key);
      throw error;
    }
  }

  return {
    get,
    delete(key: string) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}
