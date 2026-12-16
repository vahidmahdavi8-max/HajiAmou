import type { CustomLine, WhyItem } from "./engine";
import type { Category, Phase } from "./types";
import type { LibMessage } from "./library";

const CATEGORIES = new Set<Category>(["tactical", "evidence", "perspective", "recovery", "humor"]);
const PHASES = new Set<Phase>(["build", "consolidate", "simulation", "final"]);

export interface MessageBankFile {
  format: "meridian-message-bank";
  version: 1;
  exportedAt: string;
  library: LibMessage[];
  custom: Array<Omit<CustomLine, "id">>;
  reasons: string[];
}

export function createMessageBankExport(
  library: LibMessage[],
  custom: CustomLine[],
  reasons: WhyItem[],
  exportedAt = new Date().toISOString(),
): MessageBankFile {
  return {
    format: "meridian-message-bank",
    version: 1,
    exportedAt,
    library,
    custom: custom.map(({ text, category, phases, tone, short }) => ({ text, category, phases, tone, short })),
    reasons: reasons.map((item) => item.text),
  };
}

export interface ParsedMessageBank {
  custom: Array<Omit<CustomLine, "id">>;
  reasons: string[];
}

export function parseMessageBankImport(source: string): ParsedMessageBank {
  let raw: unknown;
  try {
    raw = JSON.parse(source);
  } catch {
    throw new Error("This is not valid JSON. Choose a Meridian message-bank export or compatible JSON file.");
  }
  if (Array.isArray(raw)) raw = { custom: raw };
  if (!raw || typeof raw !== "object") throw new Error("The file does not contain a message bank.");
  const data = raw as Record<string, unknown>;
  if (data.format !== undefined && (data.format !== "meridian-message-bank" || data.version !== 1)) {
    throw new Error("This message-bank format or version is not supported.");
  }
  const sourceLines = data.custom ?? data.messages ?? [];
  if (!Array.isArray(sourceLines)) throw new Error("The custom message list must be an array.");
  if (sourceLines.length > 5000) throw new Error("A single import can contain at most 5,000 messages.");
  const custom: ParsedMessageBank["custom"] = [];
  for (const [index, item] of sourceLines.entries()) {
    if (!item || typeof item !== "object") throw new Error(`Message ${index + 1} is not an object.`);
    const row = item as Record<string, unknown>;
    const text = typeof row.text === "string" ? row.text.trim() : "";
    if (!text || text.length > 400) throw new Error(`Message ${index + 1} must contain 1–400 characters of text.`);
    const category = typeof row.category === "string" && CATEGORIES.has(row.category as Category)
      ? row.category as Exclude<Category, "why">
      : "tactical";
    const phases = Array.isArray(row.phases)
      ? row.phases.filter((phase): phase is Phase => typeof phase === "string" && PHASES.has(phase as Phase))
      : [];
    const tone = typeof row.tone === "number" && Number.isFinite(row.tone)
      ? Math.max(0, Math.min(100, Math.round(row.tone)))
      : 40;
    custom.push({ text, category, phases, tone, short: row.short === true });
  }
  const rawReasons = data.reasons ?? [];
  if (!Array.isArray(rawReasons)) throw new Error("The reasons list must be an array.");
  const reasons = rawReasons.map((item, index) => {
    if (typeof item !== "string" || !item.trim() || item.trim().length > 280) {
      throw new Error(`Reason ${index + 1} must contain 1–280 characters of text.`);
    }
    return item.trim();
  });
  return { custom, reasons };
}
