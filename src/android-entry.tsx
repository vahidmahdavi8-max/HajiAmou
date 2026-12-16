import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { Keyboard, KeyboardResize } from "@capacitor/keyboard";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";
import { MeridianApp } from "@/components/meridian/app";
import { useMeridian } from "@/lib/meridian/store";
import "./styles.css";

function Chrome() {
  const theme = useMeridian((state) => state.theme);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const style = theme === "light" ? Style.Light : Style.Dark;
    void StatusBar.setStyle({ style }).catch(() => undefined);
  }, [theme]);
  return null;
}

async function bootChrome() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setBackgroundColor({ color: "#00000000" });
  } catch {
    /* status bar plugin missing in a browser build */
  }
  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Native });
    await Keyboard.setScroll({ isDisabled: false });
  } catch {
    /* keyboard plugin is Android-only here */
  }
  try {
    await SplashScreen.hide();
  } catch {
    /* splash already hidden */
  }
}

const root = document.getElementById("root");
if (root) {
  void bootChrome();
  createRoot(root).render(
    <StrictMode>
      <Chrome />
      <MeridianApp />
    </StrictMode>,
  );
}
