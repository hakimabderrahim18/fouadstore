"use client";

import React, { useState } from "react";
import { MessageCircle, CheckCircle2, AlertCircle, Loader2, Send } from "lucide-react";

interface WhatsAppNotifySettingsCardProps {
  initialPhone: string;
  initialHasKey: boolean;
}

export default function WhatsAppNotifySettingsCard({
  initialPhone,
  initialHasKey,
}: WhatsAppNotifySettingsCardProps) {
  const [phone, setPhone] = useState(initialPhone || "213555460770");
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(initialHasKey);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/whatsapp-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatsappNotifyPhone: phone.trim(),
          ...(apiKey.trim() ? { callmebotApiKey: apiKey.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur sauvegarde.");
      }
      setHasKey(data.hasApiKey);
      setApiKey("");
      setFeedback({ type: "success", text: data.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur sauvegarde.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/whatsapp-settings", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Échec du test.");
      }
      setFeedback({ type: "success", text: data.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur test.",
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Envoi Automatique WhatsApp (sans redirection client)
            </h2>
            <p className="text-xs text-slate-500">
              Recevez chaque nouvelle commande automatiquement sur votre WhatsApp dès que le client valide son formulaire.
            </p>
          </div>
        </div>

        {hasKey ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Activé (+{phone})
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full self-start sm:self-center">
            Clé API requise
          </span>
        )}
      </div>

      {/* 1-minute CallMeBot instructions */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-700 space-y-1">
        <p className="font-bold text-slate-900">Activation gratuite en 1 minute (CallMeBot) :</p>
        <p>
          1. Depuis votre téléphone (<strong>0555 46 07 70</strong>), envoyez sur WhatsApp le message{" "}
          <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 font-mono">
            I allow callmebot to send me messages
          </code>{" "}
          au numéro actif CallMeBot (<strong>+34 644 26 33 77</strong> ou <strong>+34 644 91 96 80</strong> — vérifiez sur{" "}
          <a
            href="https://www.callmebot.com/blog/free-api-whatsapp-messages/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 underline font-semibold"
          >
            callmebot.com
          </a>{" "}
          s&apos;il a changé).
        </p>
        <p>2. Copiez la clé <strong>apikey</strong> reçue en réponse et collez-la ci-dessous.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            Numéro WhatsApp destinataire
          </label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="213555460770"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            Clé API CallMeBot {hasKey ? "(laisser vide pour conserver)" : "*"}
          </label>
          <input
            type="text"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={hasKey ? "Clé enregistrée (••••••)" : "Ex: 1234567"}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:border-emerald-600 focus:bg-white"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-xs font-bold shadow-sm transition-all"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>Enregistrer</span>
        </button>

        {hasKey && (
          <button
            type="button"
            onClick={handleTest}
            disabled={isTesting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold transition-all"
          >
            {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>Tester l&apos;envoi WhatsApp</span>
          </button>
        )}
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
