import { MESSAGES, type MessageKey } from "./messages.js";

export type Lang = "en" | "zh";

export const LANG_COOKIE = "swarm_lang";

const DEFAULT_LANG: Lang = "en";

export function pickLang(
  acceptLanguage: string | null | undefined,
  cookie: string | null | undefined,
): Lang {
  const chosen = /(?:^|;\s*)swarm_lang=(en|zh)(?:;|$)/.exec(cookie ?? "")?.[1];
  if (chosen === "en" || chosen === "zh") return chosen;

  let best: Lang | undefined;
  let bestWeight = 0;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const [range = "", ...params] = part.trim().toLowerCase().split(";");
    const primary = range.trim().split("-")[0];
    if (primary !== "en" && primary !== "zh") continue;
    const q = params.map((p) => /^\s*q=([\d.]+)\s*$/.exec(p)?.[1]).find(Boolean);
    const weight = q === undefined ? 1 : Number(q);
    if (!Number.isNaN(weight) && weight > bestWeight) {
      best = primary;
      bestWeight = weight;
    }
  }
  return best ?? DEFAULT_LANG;
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function translator(lang: Lang): Translate {
  return (key, vars = {}) =>
    MESSAGES[key][lang].replace(/\{(\w+)\}/g, (hole, name: string) =>
      Object.hasOwn(vars, name) ? String(vars[name]) : hole,
    );
}

export function stringsFor(lang: Lang): Record<MessageKey, string> {
  const out: Partial<Record<MessageKey, string>> = {};
  for (const key of Object.keys(MESSAGES)) {
    if (isMessageKey(key)) {
      out[key] = MESSAGES[key][lang];
    }
  }
  // Every key in MESSAGES was populated above.
  return out as Record<MessageKey, string>;
}

function isMessageKey(value: string): value is MessageKey {
  return Object.hasOwn(MESSAGES, value);
}
