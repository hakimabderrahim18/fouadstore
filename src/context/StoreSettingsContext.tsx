"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export type OrderMode = "panier" | "direct";

interface StoreSettingsContextValue {
  orderMode: OrderMode;
  setOrderMode: (mode: OrderMode) => void;
}

const StoreSettingsContext = createContext<StoreSettingsContextValue>({
  orderMode: "panier",
  setOrderMode: () => {},
});

export function StoreSettingsProvider({ children }: { children: React.ReactNode }) {
  const [orderMode, setOrderMode] = useState<OrderMode>("panier");

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (active && (data?.orderMode === "direct" || data?.orderMode === "panier")) {
          setOrderMode(data.orderMode);
        }
      })
      .catch(() => {
        // Keep default panier
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <StoreSettingsContext.Provider value={{ orderMode, setOrderMode }}>
      {children}
    </StoreSettingsContext.Provider>
  );
}

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
