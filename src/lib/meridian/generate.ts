/**
 * One user-tapped draft. The key stays on the server.
 * Nothing is sent until this function runs, and the reply is not stored here.
 */

import { createServerFn } from "@tanstack/react-start";

interface DraftInput {
  examLabel: string;
  specialty: string;
  phase: string;
  daysLeft: number;
  tone: number;
  noNonsense: boolean;
  logs: { date: string; hours: number; questions: number; correct: number; topics: string[] }[];
  focus: string[];
}

function clip(value: string, max: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export const draftLine = createServerFn({ method: "POST" })
  .validator((input: DraftInput) => {
    const logs = Array.isArray(input?.logs) ? input.logs : [];
    const focus = Array.isArray(input?.focus) ? input.focus : [];
    return {
      examLabel: clip(String(input?.examLabel ?? ""), 80),
      specialty: clip(String(input?.specialty ?? ""), 80),
      phase: clip(String(input?.phase ?? ""), 40),
      daysLeft: Math.max(0, Math.min(2000, Number(input?.daysLeft) || 0)),
      tone: Math.max(0, Math.min(100, Number(input?.tone) || 0)),
      noNonsense: Boolean(input?.noNonsense),
      logs: logs.slice(0, 7).map((entry) => ({
        date: clip(String(entry?.date ?? ""), 20),
        hours: Math.max(0, Math.min(18, Number(entry?.hours) || 0)),
        questions: Math.max(0, Math.min(500, Math.round(Number(entry?.questions) || 0))),
        correct: Math.max(0, Math.min(500, Math.round(Number(entry?.correct) || 0))),
        topics: (Array.isArray(entry?.topics) ? entry.topics : [])
          .slice(0, 6)
          .map((topic) => clip(String(topic), 40)),
      })),
      focus: focus.slice(0, 3).map((item) => clip(String(item), 120)),
    };
  })
  .handler(async ({ data }) => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) {
      return { ok: false as const, error: "Drafts are unavailable here. The library still rotates." };
    }

    const logLine = data.logs.length
      ? data.logs
          .map(
            (entry) =>
              `${entry.date}: ${entry.hours}h, ${entry.questions} questions, ${entry.correct} correct, topics ${entry.topics.join(", ") || "none"}`,
          )
          .join(" | ")
      : "No recent log.";

    const prompt = [
      `Exam: ${data.examLabel}`,
      data.specialty ? `Specialty aim: ${data.specialty}` : "Specialty aim: not set",
      `Phase: ${data.phase}. Days left: ${data.daysLeft}.`,
      `Tone from 0 (calm, a little longer) to 100 (blunt, very short): ${data.tone}.`,
      data.noNonsense
        ? "No-nonsense is on: one short imperative sentence only."
        : "Two sentences at most. One is better.",
      data.focus.filter(Boolean).length
        ? `Today's priorities: ${data.focus.filter(Boolean).join("; ")}`
        : "No priorities written today.",
      `Log: ${logLine}`,
      "If accuracy is weak on a named topic, name the topic and the action: fewer new questions, review the misses.",
      "Do not invent numbers that were not provided.",
    ].join("\n");

    try {
      const res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "grok-4.5",
          max_tokens: 120,
          temperature: 0.7,
          messages: [
            {
              role: "system",
              content:
                "You write one study nudge for a doctor preparing for a board exam. Calm, direct, adult. No slogans, no quotes, no emoji, no exclamation marks, no therapy talk, and no 'you have got this'. Return only the nudge.",
            },
            { role: "user", content: prompt },
          ],
        }),
      });

      if (!res.ok) {
        return { ok: false as const, error: "Could not draft a line. The library is still here." };
      }
      const body = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const text = body.choices?.[0]?.message?.content?.trim().replace(/^["']|["']$/g, "") ?? "";
      if (!text) return { ok: false as const, error: "The draft came back empty." };
      return { ok: true as const, text: text.slice(0, 400) };
    } catch {
      return { ok: false as const, error: "Could not draft a line. The library is still here." };
    }
  });
