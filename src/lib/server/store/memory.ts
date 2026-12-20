import names from "../../../../data/names.sample.json";
import type { NameEntry } from "@/lib/types";
import type { StoredEvent } from "@/lib/analytics/events";
import type { Report, Store } from "./types";

/** Local development store, used only without POSTGRES_URL: a 200-name sample and counters that reset on restart. Production reads names from the database. */
export function memoryStore(): Store {
  const spend = new Map<string, number>();
  const modelSpend = new Map<string, number>();
  const settings = new Map<string, string>();
  const alerts = new Map<string, number>();
  let reports: Report[] = [];
  const events: StoredEvent[] = [];

  return {
    loadNames: async () => names as NameEntry[],
    getSetting: async (key) => settings.get(key) ?? null,
    setSettingIfMissing: async (key, value) => {
      if (!settings.has(key)) settings.set(key, value);
    },
    clearSetting: async (key) => {
      settings.delete(key);
    },
    addSpend: async (day, usd) => {
      const total = (spend.get(day) ?? 0) + usd;
      spend.set(day, total);
      return total;
    },
    getModelSpend: async (month, model) => modelSpend.get(`${month} ${model}`) ?? 0,
    addModelSpend: async (month, model, usd) => {
      const key = `${month} ${model}`;
      const total = (modelSpend.get(key) ?? 0) + usd;
      modelSpend.set(key, total);
      return total;
    },
    claimModelSpendAlert: async (month, model, level) => {
      const key = `${month} ${model}`;
      if ((alerts.get(key) ?? 0) >= level) return false;
      alerts.set(key, level);
      return true;
    },
    addReport: async (report) => {
      reports.push(report);
    },
    countReports: async () => reports.length,
    takeReports: async () => {
      const taken = reports;
      reports = [];
      return taken;
    },
    addEvent: async ({ daily, run, event }) => {
      events.push({ at: new Date(), daily, run, name: event.name, props: event.props });
    },
    listEvents: async (since) => events.filter((e) => !since || e.at >= since),
    listSpend: async (sinceDay) =>
      [...spend].filter(([date]) => !sinceDay || date >= sinceDay).map(([date, usd]) => ({ date, usd })),
  };
}
