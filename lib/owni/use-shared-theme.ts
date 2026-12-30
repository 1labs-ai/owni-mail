"use client";

// Owni's change to Bulwark Webmail, 31 December 2026.
// Takes over light or dark chosen in another Owni product, and tells them what is chosen here.
import { useEffect } from "react";
import { useThemeStore } from "@/stores/theme-store";
import { sharedDomain, sharedTheme, themeCookie } from "./theme";

export function useSharedTheme() {
  const hydrated = useThemeStore(state => state.hydrated);
  useEffect(() => {
    if (!hydrated) return;
    const take = () => {
      const shared = sharedTheme(document.cookie), now = useThemeStore.getState();
      if (shared && shared !== now.theme) now.setTheme(shared);
    };
    take();
    const stop = useThemeStore.subscribe((now, before) => {
      if (now.theme !== before.theme && now.theme !== sharedTheme(document.cookie)) document.cookie = themeCookie(now.theme, sharedDomain(location.hostname), location.protocol === "https:");
    });
    window.addEventListener("focus", take);
    return () => { stop(); window.removeEventListener("focus", take); };
  }, [hydrated]);
}
