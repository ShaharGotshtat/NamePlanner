import { nameInGame } from "@/lib/names/catalog";
import type { NameEntry } from "@/lib/types";
import { getStore } from "./store";

const CACHE_MS = 10 * 60 * 1000;
let cache: { names: NameEntry[]; gameNames: NameEntry[]; loadedAt: number } | undefined;

async function load() {
  if (!cache || Date.now() - cache.loadedAt > CACHE_MS) {
    const names = await getStore().loadNames();
    cache = { names, gameNames: names.filter(nameInGame), loadedAt: Date.now() };
  }
  return cache;
}

/** Every name in the database: for name pages, lists and looking up names that parents type. */
export const getNames = async (): Promise<NameEntry[]> => (await load()).names;

/** Only the names the game may propose, filtered once per load. */
export const getGameNames = async (): Promise<NameEntry[]> => (await load()).gameNames;
