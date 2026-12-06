"use client";

import { useEffect, useRef } from "react";

/**
 * Renders the Turnstile widget when a site key is configured. Without a key the
 * component renders nothing and the server skips verification, which is fine
 * for development but should not be used for a public launch.
 */
export function TurnstileWidget({
  siteKey,
  onToken,
}: {
  siteKey: string;
  onToken: (token: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<string | null>(null);
  const tokenHandler = useRef(onToken);
  tokenHandler.current = onToken;

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;

    const ensureScript = () =>
      new Promise<void>((resolve) => {
        if (window.turnstile) {
          resolve();
          return;
        }
        const existing = document.querySelector<HTMLScriptElement>(
          "script[data-turnstile]",
        );
        if (existing) {
          existing.addEventListener("load", () => resolve(), { once: true });
          return;
        }
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.dataset.turnstile = "true";
        script.addEventListener("load", () => resolve(), { once: true });
        document.head.appendChild(script);
      });

    ensureScript().then(() => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      widgetRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        callback: (token) => tokenHandler.current(token),
        "expired-callback": () => tokenHandler.current(""),
        "error-callback": () => tokenHandler.current(""),
      });
    });

    return () => {
      cancelled = true;
      if (widgetRef.current && window.turnstile) {
        window.turnstile.remove(widgetRef.current);
        widgetRef.current = null;
      }
    };
  }, [siteKey]);

  if (!siteKey) return null;

  return <div ref={containerRef} className="min-h-[65px]" />;
}
