"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type OrderMode = "panier" | "direct";

interface StoreSettingsContextValue {
  orderMode: OrderMode;
  metaPixelId: string;
  setOrderMode: (mode: OrderMode) => void;
}

const StoreSettingsContext = createContext<StoreSettingsContextValue>({
  orderMode: "panier",
  metaPixelId: "",
  setOrderMode: () => {},
});

export function StoreSettingsProvider({ children }: { children: React.ReactNode }) {
  const [orderMode, setOrderMode] = useState<OrderMode>("panier");
  const [metaPixelId, setMetaPixelId] = useState<string>(
    process.env.NEXT_PUBLIC_META_PIXEL_ID || ""
  );

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.orderMode === "direct" || data?.orderMode === "panier") {
          setOrderMode(data.orderMode);
        }
        if (data?.metaPixelId) {
          setMetaPixelId(String(data.metaPixelId).trim());
        }
      })
      .catch(() => {
        // Keep defaults
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <StoreSettingsContext.Provider value={{ orderMode, metaPixelId, setOrderMode }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
