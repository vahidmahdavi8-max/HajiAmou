/**
 * Android local notifications via Capacitor.
 * Alarms are registered with the system, so they survive the app being closed.
 * The plugin's boot receiver puts them back after a restart.
 */

import { Capacitor, registerPlugin } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";
import type { Category } from "./types";
import {
  buildNotificationPlan,
  isCategory,
  loadPlan,
  planSignature,
  storePlan,
  type PlanSource,
} from "./notification-plan";
import { useMeridian } from "./store";

const CHANNEL_ID = "meridian-lines";

interface MeridianNativePlugin {
  openBatterySettings(): Promise<void>;
}

const MeridianNative = registerPlugin<MeridianNativePlugin>("MeridianNative");

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function hapticTap(strength: "light" | "medium" = "light"): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await Haptics.impact({ style: strength === "medium" ? ImpactStyle.Medium : ImpactStyle.Light });
  } catch {
    /* the web preview has no vibrator */
  }
}

export async function openBatterySettings(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await MeridianNative.openBatterySettings();
  } catch {
    /* older builds without the plugin */
  }
}

export async function openExactAlarmSettings(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await LocalNotifications.changeExactNotificationSetting();
  } catch {
    /* not Android, or the screen is unavailable */
  }
}

async function exactGranted(): Promise<boolean> {
  try {
    const status = await LocalNotifications.checkExactNotificationSetting();
    return status.exact_alarm === "granted";
  } catch {
    return false;
  }
}

function sourceFrom(data: PlanSource): PlanSource {
  return data;
}

let queue: Promise<unknown> = Promise.resolve();

/** One reschedule at a time, so a cancel never interleaves with another run's schedule. */
export function rescheduleNativeNotifications(data?: PlanSource): ReturnType<typeof runReschedule> {
  const run = queue.then(() => runReschedule(data));
  queue = run.catch(() => undefined);
  return run;
}

async function runReschedule(data?: PlanSource): Promise<{
  scheduled: number;
  exact: boolean;
  permission: "granted" | "denied" | "prompt";
}> {
  const state = data ?? sourceFrom(useMeridian.getState());
  const plan = buildNotificationPlan(state, new Date());
  storePlan(plan);

  if (!isNativeApp()) {
    const permission =
      typeof Notification === "undefined"
        ? "denied"
        : Notification.permission === "granted"
          ? "granted"
          : Notification.permission === "denied"
            ? "denied"
            : "prompt";
    return { scheduled: 0, exact: false, permission };
  }

  let permission: "granted" | "denied" | "prompt" = "prompt";
  try {
    const current = await LocalNotifications.checkPermissions();
    permission = current.display === "granted" ? "granted" : current.display === "denied" ? "denied" : "prompt";
  } catch {
    return { scheduled: 0, exact: false, permission: "denied" };
  }

  const previous = loadPlan();
  try {
    const pending = await LocalNotifications.getPending();
    const ids = new Map<number, { id: number }>();
    for (const note of previous) ids.set(note.id, { id: note.id });
    for (const note of pending.notifications) ids.set(note.id, { id: note.id });
    if (ids.size > 0) await LocalNotifications.cancel({ notifications: [...ids.values()] });
  } catch {
    /* a failed cancel is retried on the next reschedule */
  }

  if (permission !== "granted" || plan.length === 0) {
    return { scheduled: 0, exact: false, permission };
  }

  const exact = await exactGranted();
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: "Study lines",
      description: "Scheduled study reminders",
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    /* channel already exists */
  }

  const notifications = plan.map((note) => ({
    id: note.id,
    title: "Meridian",
    body: note.text,
    channelId: CHANNEL_ID,
    actionTypeId: "MERIDIAN_LINE",
    autoCancel: true,
    smallIcon: "ic_stat_meridian",
    extra: {
      slotId: note.slotId,
      messageId: note.messageId,
      text: note.text,
      category: note.category,
      at: note.at,
    },
    schedule: {
      at: new Date(note.at),
      allowWhileIdle: true,
    },
    /* Default is exact. Leaving it on when the user has not allowed exact alarms opens system settings. */
    isExactNotification: exact,
    isExactMandatory: false,
  }));

  let scheduled = 0;
  for (let index = 0; index < notifications.length; index += 40) {
    const batch = notifications.slice(index, index + 40);
    try {
      await LocalNotifications.schedule({ notifications: batch });
      scheduled += batch.length;
    } catch (error) {
      console.error("[meridian] notification schedule failed", error);
    }
  }
  return { scheduled, exact, permission };
}

export async function enableNotifications(): Promise<{
  scheduled: number;
  exact: boolean;
  permission: "granted" | "denied" | "prompt";
}> {
  if (!isNativeApp()) {
    if (typeof Notification === "undefined") return { scheduled: 0, exact: false, permission: "denied" };
    const result = await Notification.requestPermission();
    const permission = result === "granted" ? "granted" : result === "denied" ? "denied" : "prompt";
    return { scheduled: 0, exact: false, permission };
  }
  try {
    await LocalNotifications.requestPermissions();
  } catch {
    return { scheduled: 0, exact: false, permission: "denied" };
  }
  return rescheduleNativeNotifications();
}

function lineFromExtra(extra: Record<string, unknown> | undefined, fallbackAt: string): {
  messageId: string;
  text: string;
  category: Category;
  slotId: string;
  at: string;
} | null {
  if (!extra) return null;
  const messageId = typeof extra.messageId === "string" ? extra.messageId : "";
  const text = typeof extra.text === "string" ? extra.text : "";
  const slotId = typeof extra.slotId === "string" ? extra.slotId : "";
  const at = typeof extra.at === "string" ? extra.at : fallbackAt;
  if (!messageId || !text || !slotId || !isCategory(extra.category)) return null;
  return { messageId, text, category: extra.category, slotId, at };
}

let started = false;
let lastSignature = "";
let timer = 0;

export function startNativeNotifications(): void {
  if (started) return;
  started = true;
  const state = useMeridian.getState();
  storePlan(buildNotificationPlan(state, new Date()));
  lastSignature = planSignature(state);

  if (isNativeApp()) {
    void LocalNotifications.registerActionTypes({
      types: [
        {
          id: "MERIDIAN_LINE",
          actions: [
            { id: "done", title: "Done" },
            { id: "later", title: "Later" },
          ],
        },
      ],
    }).catch(() => undefined);

    const deliver = (extra: Record<string, unknown> | undefined, actionId: string) => {
      const line = lineFromExtra(extra, new Date().toISOString());
      if (!line) return;
      const store = useMeridian.getState();
      store.presentLine(line);
      if (actionId === "done") store.respond("done");
      if (actionId === "later") store.respond("later");
    };

    void LocalNotifications.addListener("localNotificationReceived", (notification) => {
      deliver(notification.extra as Record<string, unknown> | undefined, "show");
    });
    void LocalNotifications.addListener("localNotificationActionPerformed", (event) => {
      deliver(event.notification.extra as Record<string, unknown> | undefined, event.actionId);
    });
    void rescheduleNativeNotifications(state);
  }

  useMeridian.subscribe((next) => {
    const signature = planSignature(next);
    if (signature === lastSignature) return;
    lastSignature = signature;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      void rescheduleNativeNotifications(next);
    }, 350);
  });
}

export async function notificationStatus(): Promise<{
  native: boolean;
  permission: "granted" | "denied" | "prompt" | "unsupported";
  exact: "granted" | "denied" | "unavailable";
  pending: number;
}> {
  if (!isNativeApp()) {
    if (typeof Notification === "undefined") {
      return { native: false, permission: "unsupported", exact: "unavailable", pending: 0 };
    }
    const permission =
      Notification.permission === "granted" ? "granted" : Notification.permission === "denied" ? "denied" : "prompt";
    return { native: false, permission, exact: "unavailable", pending: 0 };
  }
  try {
    const current = await LocalNotifications.checkPermissions();
    const exact = (await exactGranted()) ? "granted" : "denied";
    const pending = await LocalNotifications.getPending();
    const permission = current.display === "granted" ? "granted" : current.display === "denied" ? "denied" : "prompt";
    return { native: true, permission, exact, pending: pending.notifications.length };
  } catch {
    return { native: true, permission: "denied", exact: "unavailable", pending: 0 };
  }
}
