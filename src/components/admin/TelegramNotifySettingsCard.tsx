"use client";

import React, { useState } from "react";
import { Send, CheckCircle2, AlertCircle, Loader2, Search, Bot } from "lucide-react";

interface TelegramNotifySettingsCardProps {
  initialHasToken: boolean;
  initialChatId: string;
}

export default function TelegramNotifySettingsCard({
  initialHasToken,
  initialChatId,
}: TelegramNotifySettingsCardProps) {
  const [botToken, setBotToken] = useState("");
  const [chatId, setChatId] = useState(initialChatId || "");
  const [hasToken, setHasToken] = useState(initialHasToken);
  const [isSaving, setIsSaving] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isConfigured = hasToken && Boolean(chatId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/telegram-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(botToken.trim() ? { telegramBotToken: botToken.trim() } : {}),
          telegramChatId: chatId.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur sauvegarde.");
      }
      setHasToken(data.hasToken);
      setChatId(data.chatId);
      setBotToken("");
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

  const handleDetectChatId = async () => {
    setIsDetecting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/telegram-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "detect",
          botToken: botToken.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Impossible de détecter le Chat ID.");
      }
      setChatId(data.chatId);
      setHasToken(true);
      setBotToken("");
      setFeedback({ type: "success", text: data.message });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur détection.",
      });
    } finally {
      setIsDetecting(false);
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/telegram-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          botToken: botToken.trim() || undefined,
          chatId: chatId.trim() || undefined,
        }),
      });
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
          <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center flex-shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Bot Telegram — Notifications Automatiques de Commandes
            </h2>
            <p className="text-xs text-slate-500">
              Recevez chaque nouvelle commande instantanément sur votre Telegram dès que le client valide son formulaire.
            </p>
          </div>
        </div>

        {isConfigured ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-center">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Activé (Chat: {chatId})
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full self-start sm:self-center">
            Configuration requise
          </span>
        )}
      </div>

      {/* 2-step Telegram setup guide */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-700 space-y-1">
        <p className="font-bold text-slate-900">Configuration gratuite en 30 secondes :</p>
        <p>
          1. Sur Telegram, ouvrez{" "}
          <a
            href="https://t.me/BotFather"
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-600 underline font-bold"
          >
            @BotFather
          </a>
          , envoyez <code className="bg-white px-1.5 py-0.5 rounded border font-mono">/newbot</code>, donnez un nom à votre bot, puis copiez le <strong>Bot Token</strong> ci-dessous.
        </p>
        <p>
          2. Ouvrez votre nouveau bot sur Telegram et cliquez sur <strong>Démarrer (/start)</strong>, puis cliquez ici sur <strong>« Détecter mon Chat ID »</strong>.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            Bot Token Telegram {hasToken ? "(laisser vide pour conserver)" : "*"}
          </label>
          <input
            type="text"
            value={botToken}
            onChange={(e) => setBotToken(e.target.value)}
            placeholder={hasToken ? "Token enregistré (••••••)" : "Ex: 7123456789:AAH..."}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:border-sky-600 focus:bg-white"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
            Chat ID Telegram *
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="Ex: 123456789"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:border-sky-600 focus:bg-white"
            />
            <button
              type="button"
              onClick={handleDetectChatId}
              disabled={isDetecting}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-white text-xs font-bold flex-shrink-0 transition-all"
              title="Détecter automatiquement votre Chat ID après avoir envoyé /start au bot"
            >
              {isDetecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>Détecter</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-white text-xs font-bold shadow-sm transition-all"
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>Enregistrer</span>
        </button>

        {isConfigured && (
          <button
            type="button"
            onClick={handleTest}
            disabled={isTesting}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold transition-all"
          >
            {isTesting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>Tester le Bot Telegram</span>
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
