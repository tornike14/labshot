"use client";

import { useCallback, useSyncExternalStore } from "react";

// The key is the reader's own and is never sent to this app's server, so it
// lives in their browser and nowhere else. Session storage is the default:
// persisting it is a choice they make on purpose, not one made for them.
const STORAGE_KEY = "labshot.apiKey";

// same store pattern as useSessions, so every component sees one value
let cache: string | null | undefined;
const listeners = new Set<() => void>();

function readStored(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return (
      window.sessionStorage.getItem(STORAGE_KEY) ??
      window.localStorage.getItem(STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): string | null {
  if (cache === undefined) cache = readStored();
  return cache;
}

function emit(next: string | null) {
  cache = next;
  listeners.forEach((listener) => listener());
}

function forget() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage can be blocked entirely; the in-memory value still applies
  }
}

export function useApiKey() {
  const key = useSyncExternalStore(subscribe, getSnapshot, () => null);

  const save = useCallback((value: string, remember: boolean) => {
    const trimmed = value.trim();
    forget();
    try {
      const store = remember ? window.localStorage : window.sessionStorage;
      store.setItem(STORAGE_KEY, trimmed);
    } catch {
      // blocked storage is not fatal, the key just will not outlive the page
    }
    emit(trimmed);
  }, []);

  const clear = useCallback(() => {
    forget();
    emit(null);
  }, []);

  return { key, save, clear };
}

export function maskKey(key: string): string {
  return `····${key.slice(-4)}`;
}

export function looksLikeAnthropicKey(value: string): boolean {
  return /^sk-ant-[\w-]{20,}$/.test(value.trim());
}

// Proves the key works before the reader spends anything on a real page. The
// models endpoint is authenticated but costs no tokens, and it is also the
// first request they can watch leave for api.anthropic.com instead of here.
export async function validateKey(
  value: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  let response: Response;
  try {
    response = await fetch("https://api.anthropic.com/v1/models?limit=1", {
      headers: {
        "x-api-key": value.trim(),
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
    });
  } catch {
    return { ok: false, reason: "Could not reach Anthropic. Check your connection." };
  }
  if (response.ok) return { ok: true };
  if (response.status === 401 || response.status === 403) {
    return { ok: false, reason: "Anthropic rejected that key." };
  }
  return { ok: false, reason: `Anthropic replied ${response.status}.` };
}
