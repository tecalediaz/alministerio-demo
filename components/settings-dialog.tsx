"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { SettingsDialogContent } from "@/components/settings-forms";

export type SettingsProfile = {
  email: string;
  displayName: string;
  phoneDisplay: string;
};

type SettingsUiValue = {
  profile: SettingsProfile;
  openSettings: () => void;
};

const SettingsUiContext = createContext<SettingsUiValue | null>(null);

export function useSettingsUi(): SettingsUiValue {
  const ctx = useContext(SettingsUiContext);
  if (!ctx) {
    throw new Error("useSettingsUi debe usarse dentro de SettingsUiProvider");
  }
  return ctx;
}

export function SettingsUiProvider({
  profile,
  children,
}: {
  profile: SettingsProfile;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("settings") !== "1") return;
    setOpen(true);
    params.delete("settings");
    const search = params.toString();
    const url = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", url);
  }, []);

  const openSettings = useCallback(() => setOpen(true), []);
  const onClose = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ profile, openSettings }), [profile, openSettings]);

  return (
    <SettingsUiContext.Provider value={value}>
      {children}
        {open ? (
          <SettingsDialogContent
            email={profile.email}
            displayName={profile.displayName}
            phoneDisplay={profile.phoneDisplay}
            onClose={onClose}
          />
        ) : null}
    </SettingsUiContext.Provider>
  );
}
