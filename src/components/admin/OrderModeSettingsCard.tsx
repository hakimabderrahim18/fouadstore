"use client";

import React, { useState } from "react";
import { ShoppingCart, Zap, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface OrderModeSettingsCardProps {
  initialOrderMode: "panier" | "direct";
}

export default function OrderModeSettingsCard({
  initialOrderMode,
}: OrderModeSettingsCardProps) {
  const [orderMode, setOrderMode] = useState<"panier" | "direct">(initialOrderMode);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSelectMode = async (mode: "panier" | "direct") => {
    if (mode === orderMode || isSaving) return;
    const prev = orderMode;
    setOrderMode(mode);
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderMode: mode }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur sauvegarde.");
      }
      setOrderMode(data.orderMode);
      setFeedback({ type: "success", text: data.message });
    } catch (err) {
      setOrderMode(prev);
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur sauvegarde.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Mode de Commande sur la Boutique (Panier ou Formulaire Direct)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Choisissez si le client passe par un panier ou remplit le formulaire directement sur la page produit.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-center ${
            orderMode === "direct"
              ? "bg-blue-50 text-blue-700 border-blue-200"
              : "bg-emerald-50 text-emerald-700 border-emerald-200"
          }`}
        >
          {isSaving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <span
              className={`w-2 h-2 rounded-full ${
                orderMode === "direct" ? "bg-blue-500" : "bg-emerald-500"
              }`}
            />
          )}
          <span>{orderMode === "direct" ? "Formulaire Direct" : "Mode Panier"}</span>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => handleSelectMode("panier")}
          disabled={isSaving}
          className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3.5 ${
            orderMode === "panier"
              ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20"
              : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              orderMode === "panier"
                ? "bg-emerald-600 text-white"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            <ShoppingCart className="w-5 h-5" />
          </div>
          <div>
            <p className="font-extrabold text-sm text-slate-900">Mode Panier</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Le client ajoute plusieurs produits au panier puis valide sa commande sur /checkout.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectMode("direct")}
          disabled={isSaving}
          className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3.5 ${
            orderMode === "direct"
              ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20"
              : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
          }`}
        >
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              orderMode === "direct"
                ? "bg-blue-600 text-white"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <p className="font-extrabold text-sm text-slate-900">Formulaire Direct (Sans Panier)</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Le formulaire de commande s&apos;affiche directement sur chaque fiche produit, sans panier.
            </p>
          </div>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-xl border ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
