"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveAccountsTablaColumnPrefsAction } from "@/app/actions/accounts-tabla-prefs";
import {
  sanitizeAccountsTablaColumnPrefs,
  type PrefsState,
  type TablaTableId,
  TABLA_COLUMN_OPTIONS,
} from "@/lib/accounts-tabla-column-prefs";

export type { TablaTableId, PrefsState };
export { TABLA_COLUMN_OPTIONS };

const STORAGE_KEY = "alministerio-accounts-tabla-columns-v1";

function loadPrefsFromLocalStorage(): PrefsState {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const p = JSON.parse(raw) as unknown;
    return sanitizeAccountsTablaColumnPrefs(p);
  } catch {
    return {};
  }
}

function mergeInitial(server: PrefsState | null | undefined): PrefsState {
  if (server !== null && server !== undefined) {
    return { ...server };
  }
  return loadPrefsFromLocalStorage();
}

export function useAccountsTablaColumnPrefs(options?: {
  initialFromServer?: PrefsState | null;
}) {
  const [prefs, setPrefs] = useState<PrefsState>(() =>
    mergeInitial(options?.initialFromServer),
  );

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const schedulePersist = useCallback((next: PrefsState) => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      const cleaned = sanitizeAccountsTablaColumnPrefs(next);
      void saveAccountsTablaColumnPrefsAction(cleaned);
    }, 400);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const isVisible = useCallback(
    (table: TablaTableId, colId: string) => prefs[table]?.[colId] !== false,
    [prefs],
  );

  const setVisible = useCallback(
    (table: TablaTableId, colId: string, visible: boolean) => {
      setPrefs((prev) => {
        const tablePrefs = { ...(prev[table] ?? {}) };
        if (visible) {
          delete tablePrefs[colId];
        } else {
          tablePrefs[colId] = false;
        }
        const next: PrefsState = { ...prev };
        if (Object.keys(tablePrefs).length === 0) {
          delete next[table];
        } else {
          next[table] = tablePrefs;
        }
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        schedulePersist(next);
        return next;
      });
    },
    [schedulePersist],
  );

  const editMode = prefs.editMode === true;

  const setEditMode = useCallback(
    (on: boolean) => {
      setPrefs((prev) => {
        const next: PrefsState = { ...prev };
        if (on) next.editMode = true;
        else delete next.editMode;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        schedulePersist(next);
        return next;
      });
    },
    [schedulePersist],
  );

  return { isVisible, setVisible, editMode, setEditMode };
}
