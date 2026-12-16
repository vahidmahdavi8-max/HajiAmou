import { useEffect, useState } from "react";
import { AlignLeft, Calendar, SlidersHorizontal } from "lucide-react";
import { useMeridian } from "@/lib/meridian/store";
import { Lines } from "./lines";
import { Plan } from "./plan";
import { Today } from "./today";
import { cn } from "./ui";

type View = "today" | "lines" | "plan";

const NAV: { id: View; label: string; icon: typeof Calendar }[] = [
  { id: "today", label: "Today", icon: Calendar },
  { id: "lines", label: "Lines", icon: AlignLeft },
  { id: "plan", label: "Plan", icon: SlidersHorizontal },
];

function useBoot() {
  useEffect(() => {
    let timer = 0;
    let started = false;

    const applyTheme = () => {
      const theme = useMeridian.getState().theme;
      document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
      try {
        localStorage.setItem("meridian-theme", theme);
      } catch {
        /* storage may be blocked */
      }
    };

    const boot = () => {
      if (started) return;
      started = true;
      applyTheme();
      void import("@/lib/meridian/native-notifications").then((mod) => {
        mod.startNativeNotifications();
        useMeridian.getState().sync(new Date());
      });
      timer = window.setInterval(() => useMeridian.getState().sync(new Date()), 20000);
    };

    const unsubStore = useMeridian.subscribe((state, previous) => {
      if (state.theme !== previous.theme) applyTheme();
      const active = state.active;
      if (!active || active.manual || active.key === previous.active?.key) return;
      if (Date.now() - Date.parse(active.at) > 20000) return;
      void import("@capacitor/core")
        .then(({ Capacitor }) => {
          if (Capacitor.isNativePlatform()) return;
          if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
          try {
            new Notification("Meridian", { body: active.text, tag: active.key });
          } catch {
            /* the card on screen is the fallback */
          }
        })
        .catch(() => undefined);
    });

    const unsubHydrate = useMeridian.persist.onFinishHydration(boot);
    if (useMeridian.persist.hasHydrated()) boot();
    void useMeridian.persist.rehydrate();

    const onVisible = () => {
      if (document.visibilityState === "visible") useMeridian.getState().sync(new Date());
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      unsubHydrate();
      unsubStore();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}

export function MeridianApp() {
  const [view, setView] = useState<View>("today");
  useBoot();

  useEffect(() => {
    let remove = () => {};
    void import("@capacitor/core").then(async ({ Capacitor }) => {
      if (!Capacitor.isNativePlatform()) return;
      const { App } = await import("@capacitor/app");
      const handle = await App.addListener("backButton", () => {
        setView((current) => {
          if (current !== "today") return "today";
          void App.exitApp();
          return current;
        });
      });
      remove = () => {
        void handle.remove();
      };
    });
    return () => remove();
  }, []);

  return (
    <div className="safe-bottom safe-top mx-auto min-h-dvh w-full max-w-lg px-5">
      <header className="mb-8">
        <p className="font-serif text-lg tracking-tight">Meridian</p>
      </header>
      <main>
        {view === "today" ? <Today onPlan={() => setView("plan")} /> : null}
        {view === "lines" ? <Lines /> : null}
        {view === "plan" ? <Plan /> : null}
      </main>
      <nav className="nav-safe fixed inset-x-0 bottom-0 border-t border-line bg-bg" aria-label="Primary">
        <div className="mx-auto grid max-w-lg grid-cols-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setView(item.id)}
                className={cn(
                  "press flex min-h-16 flex-col items-center justify-center gap-1 text-sm",
                  active ? "text-fg" : "text-muted",
                )}
              >
                <Icon className="size-5" strokeWidth={1.5} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
