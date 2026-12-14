"use client";

import React, { useState } from "react";
import { Activity, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface MetaPixelSettingsCardProps {
  initialPixelId: string;
}

export default function MetaPixelSettingsCard({
  initialPixelId,
}: MetaPixelSettingsCardProps) {
  const [pixelId, setPixelId] = useState(initialPixelId);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metaPixelId: pixelId.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur lors de la sauvegarde.");
      }
      setPixelId(data.metaPixelId || "");
      setFeedback({
        type: "success",
        text: data.message || "Meta Pixel enregistré !",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Impossible d'enregistrer le Meta Pixel.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Meta Pixel (Facebook / Instagram Ads)
            </h2>
            <p className="text-xs text-slate-500">
              Suivi automatique des événements : PageView, ViewContent, AddToCart, InitiateCheckout, Purchase.
            </p>
          </div>
        </div>

        {pixelId ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Actif ({pixelId})
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1 rounded-full self-start sm:self-center">
            Non configuré
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={pixelId}
          onChange={(e) => setPixelId(e.target.value)}
          placeholder="Entrez votre Meta Pixel ID (ex: 123456789012345)"
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono text-slate-900 focus:outline-none focus:border-blue-600 focus:bg-white"
        />
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-xs font-bold shadow-sm transition-all"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>Enregistrer Pixel ID</span>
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
    </form>
  );
}
