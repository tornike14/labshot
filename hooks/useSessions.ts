"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  deleteSession,
  loadSessions,
  saveSession,
  type SavedSession,
} from "@/lib/sessions";

const EMPTY: SavedSession[] = [];
let cache: SavedSession[] | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): SavedSession[] {
  if (cache === null) cache = loadSessions();
  return cache;
}

function emit(next: SavedSession[]) {
  cache = next;
  listeners.forEach((listener) => listener());
}

export function useSessions() {
  const sessions = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);

  const save = useCallback((session: SavedSession) => {
    emit(saveSession(session));
  }, []);

  const remove = useCallback((id: string) => {
    emit(deleteSession(id));
  }, []);

  return { sessions, save, remove };
}
