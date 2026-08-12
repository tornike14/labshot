"use client";

import { useEffect, useState } from "react";
import {
  looksLikeAnthropicKey,
  maskKey,
  useApiKey,
  validateKey,
} from "@/hooks/useApiKey";

export function ApiKeyDialog({ onClose }: { onClose: () => void }) {
  const { key, save, clear } = useApiKey();
  const [value, setValue] = useState("");
  const [remember, setRemember] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const submit = async () => {
    const trimmed = value.trim();
    if (!looksLikeAnthropicKey(trimmed)) {
      setError("That does not look like an Anthropic key. They start sk-ant-.");
      return;
    }
    setChecking(true);
    setError(null);
    // costs no tokens, and it is the first request that visibly leaves for
    // Anthropic rather than for this app
    const result = await validateKey(trimmed);
    setChecking(false);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    save(trimmed, remember);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Use your own Anthropic key"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center overflow-auto bg-foreground/60 p-4 backdrop-blur-sm sm:items-center"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm"
      >
        <h2 className="text-base font-semibold tracking-tight">
          Use your own Anthropic key
        </h2>

        {key ? (
          <p className="mt-1 text-sm text-muted">
            Currently using your key{" "}
            <span className="font-mono tabular-nums">{maskKey(key)}</span>.
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted">
            The shared demo key allows a few runs an hour. Your own key removes
            that limit and the batch cap.
          </p>
        )}

        <div className="mt-4">
          <div className="flex gap-2">
            <input
              type={reveal ? "text" : "password"}
              value={value}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder="sk-ant-..."
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm outline-none focus:border-accent/60"
            />
            <button
              type="button"
              onClick={() => setReveal((r) => !r)}
              aria-label={reveal ? "Hide the key" : "Show the key"}
              className="shrink-0 rounded-lg border border-border px-3 text-xs text-muted transition-colors hover:border-accent/50 hover:text-foreground"
            >
              {reveal ? "Hide" : "Show"}
            </button>
          </div>

          {error && <p className="mt-2 text-xs text-accent">{error}</p>}

          <p className="mt-3 text-xs leading-relaxed text-muted">
            This key is sent straight from your browser to Anthropic. It never
            reaches labshot&apos;s servers, and you can confirm that in your
            browser&apos;s network tab.
          </p>

          <label className="mt-3 flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Remember on this device
          </label>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {remember
              ? "Kept in this browser until you remove it."
              : "Kept for this tab only, then forgotten."}
          </p>

          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted">
            Create one at{" "}
            <a
              href="https://console.anthropic.com/settings/keys"
              target="_blank"
              rel="noreferrer noopener"
              className="text-accent underline underline-offset-2"
            >
              console.anthropic.com
            </a>
            , and set a spend limit on it so a mistake stays cheap.
          </p>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            onClick={submit}
            disabled={checking || value.trim().length === 0}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            {checking ? "Checking…" : "Use key"}
          </button>
          <button
            onClick={onClose}
            className="text-[13px] text-muted transition-colors hover:text-foreground"
          >
            Cancel
          </button>
          {key && (
            <button
              onClick={() => {
                clear();
                onClose();
              }}
              className="ml-auto text-[13px] text-accent transition-opacity hover:opacity-70"
            >
              Remove key
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
