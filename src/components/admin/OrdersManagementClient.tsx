"use client";

import React, { useState } from "react";
import {
  Truck,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Send,
  Trash2,
  Phone,
  MapPin,
  Package,
  Settings,
  ChevronDown,
  ChevronUp,
  Search,
  Eye,
  X,
  FileText,
  Building,
} from "lucide-react";
import { Order } from "@/lib/types";

interface NoestSettingsState {
  hasToken: boolean;
  maskedToken: string;
  guid: string;
  autoSend: boolean;
}

interface OrdersManagementClientProps {
  initialOrders: Order[];
  initialNoestSettings: NoestSettingsState;
}

const STATUS_BADGES: Record<string, string> = {
  "en attente": "bg-amber-50 text-amber-700 border-amber-200",
  confirmée: "bg-blue-50 text-blue-700 border-blue-200",
  expédiée: "bg-indigo-50 text-indigo-700 border-indigo-200",
  livrée: "bg-emerald-50 text-emerald-700 border-emerald-200",
  annulée: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function OrdersManagementClient({
  initialOrders,
  initialNoestSettings,
}: OrdersManagementClientProps) {
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<string>("toutes");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // NOEST Settings state
  const [showNoestConfig, setShowNoestConfig] = useState(!initialNoestSettings.hasToken);
  const [noestSettings, setNoestSettings] = useState<NoestSettingsState>(initialNoestSettings);
  const [apiTokenInput, setApiTokenInput] = useState("");
  const [guidInput, setGuidInput] = useState(initialNoestSettings.guid || "RQH0BHZ6");
  const [autoSendInput, setAutoSendInput] = useState(initialNoestSettings.autoSend);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  // Per-order loading states
  const [pushingId, setPushingId] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === "toutes" ? true : o.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;
    return (
      matchesStatus &&
      (o.orderNumber.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q) ||
        o.customer.wilayaName.toLowerCase().includes(q) ||
        o.customer.commune.toLowerCase().includes(q))
    );
  });

  const statusCounts = orders.reduce<Record<string, number>>(
    (acc, o) => {
      acc.toutes = (acc.toutes || 0) + 1;
      acc[o.status] = (acc[o.status] || 0) + 1;
      return acc;
    },
    { toutes: 0 }
  );

  const handleSaveNoestSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    try {
      const res = await fetch("/api/admin/noest-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          apiToken: apiTokenInput.trim() || undefined,
          guid: guidInput.trim() || "RQH0BHZ6",
          autoSend: autoSendInput,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur lors de l'enregistrement.");
      }
      setNoestSettings(data.settings);
      setApiTokenInput("");
      showToast("success", "Configuration NOEST Express enregistrée !");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Impossible de sauvegarder les identifiants."
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handlePushToNoest = async (orderId: string) => {
    setPushingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/noest`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur lors de l'envoi vers NOEST.");
      }

      setOrders((prev) =>
        prev.map((o) =>
          o._id === orderId
            ? {
                ...o,
                status: data.status || "expédiée",
                noest: data.noest,
              }
            : o
        )
      );
      showToast("success", data.message || `Colis créé sur NOEST (${data.tracking}) !`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Erreur lors de l'envoi vers NOEST."
      );
    } finally {
      setPushingId(null);
    }
  };

  const handleRefreshTracking = async (orderId: string) => {
    setRefreshingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/noest`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Impossible d'actualiser le suivi.");
      }
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, noest: data.noest } : o))
      );
      showToast("success", `Statut NOEST : ${data.noest.status}`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Erreur d'actualisation."
      );
    } finally {
      setRefreshingId(null);
    }
  };

  const handleStatusChange = async (orderId: string, newStatus: Order["status"]) => {
    setUpdatingStatusId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur mise à jour.");
      }
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status: newStatus } : o))
      );
      showToast("success", "Statut mis à jour.");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Erreur mise à jour statut."
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDeleteOrder = async (orderId: string, orderNumber: string) => {
    if (!confirm(`Supprimer la commande ${orderNumber} ?`)) return;
    setDeletingId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur suppression.");
      }
      setOrders((prev) => prev.filter((o) => o._id !== orderId));
      showToast("success", `Commande ${orderNumber} supprimée.`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Erreur suppression."
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border max-w-md ${
            toast.type === "success"
              ? "bg-slate-900 text-white border-slate-700"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-white flex-shrink-0" />
          )}
          <span className="text-sm font-semibold">{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <Truck className="w-7 h-7 text-blue-600" />
            <span>Commandes &amp; NOEST Express</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Gérez vos commandes clients et expédiez directement vers votre compte NOEST Express (app.noest-dz.com).
          </p>
        </div>

        <button
          onClick={() => setShowNoestConfig((v) => !v)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
        >
          <Settings className="w-4 h-4 text-amber-400" />
          <span>Configuration API NOEST</span>
          {showNoestConfig ? (
            <ChevronUp className="w-4 h-4" />
          ) : (
            <ChevronDown className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* NOEST API Configuration Panel */}
      {showNoestConfig && (
        <form
          onSubmit={handleSaveNoestSettings}
          className="bg-white p-6 rounded-3xl border border-blue-200 shadow-sm space-y-4"
        >
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Identifiants API NOEST Express (v2.4)
                </h2>
                <p className="text-xs text-slate-500">
                  {noestSettings.hasToken ? (
                    <span className="text-emerald-600 font-semibold">
                      ✓ Token configuré ({noestSettings.maskedToken})
                    </span>
                  ) : (
                    <span className="text-amber-600 font-semibold">
                      ⚠ Copiez et collez votre API TOKEN complet depuis app.noest-dz.com
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                API TOKEN {noestSettings.hasToken ? "(laisser vide pour conserver l'actuel)" : "*"}
              </label>
              <input
                type="text"
                value={apiTokenInput}
                onChange={(e) => setApiTokenInput(e.target.value)}
                placeholder={
                  noestSettings.hasToken
                    ? noestSettings.maskedToken
                    : "Collez votre API TOKEN complet (ex: 81Knpe3TU9mvzLAuxbeBRZ8...)"
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                GUID (Identifiant Vendeur) *
              </label>
              <input
                type="text"
                required
                value={guidInput}
                onChange={(e) => setGuidInput(e.target.value)}
                placeholder="RQH0BHZ6"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono focus:outline-none focus:border-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSendInput}
                onChange={(e) => setAutoSendInput(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs font-semibold text-slate-700">
                Envoyer automatiquement chaque nouvelle commande vers NOEST Express
              </span>
            </label>

            <button
              type="submit"
              disabled={isSavingSettings}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-xs font-bold shadow-md transition-all"
            >
              {isSavingSettings ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Enregistrer la configuration</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Tabs */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par N°, nom, téléphone, wilaya..."
            className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-blue-600"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {["toutes", "en attente", "confirmée", "expédiée", "livrée", "annulée"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold capitalize transition-all border ${
                statusFilter === st
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {st} ({statusCounts[st] || 0})
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-bold text-slate-700">Aucune commande trouvée.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const orderId = order._id || order.orderNumber;
            const hasTracking = Boolean(order.noest?.tracking);

            return (
              <div
                key={orderId}
                className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4"
              >
                {/* Top row: Order number, date, status, total */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="font-mono font-extrabold text-sm text-slate-900 bg-slate-100 px-3 py-1 rounded-lg">
                      {order.orderNumber}
                    </span>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border capitalize ${
                        STATUS_BADGES[order.status] || "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {order.status}
                    </span>
                    <span className="text-xs text-slate-400">
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString("fr-FR")
                        : ""}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-lg font-black text-slate-900">
                      {order.total.toLocaleString("fr-FR")} DA
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      dont livraison : {order.shippingFee.toLocaleString("fr-FR")} DA
                    </span>
                  </div>
                </div>

                {/* Middle: Customer + Items */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1.5">
                    <p className="font-bold text-slate-900">{order.customer.fullName}</p>
                    <p className="text-slate-600 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-blue-600" />
                      <a href={`tel:${order.customer.phone}`} className="font-semibold hover:underline">
                        {order.customer.phone}
                      </a>
                    </p>
                    <p className="text-slate-600 flex items-start gap-1.5 text-xs">
                      <MapPin className="w-3.5 h-3.5 text-rose-500 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>{order.customer.wilayaName}</strong> — {order.customer.commune}
                        <br />
                        {order.customer.address}
                        {order.deliveryMode === "bureau" && order.customer.stopDeskAgency?.code && (
                          <span className="ml-1.5 inline-block bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold">
                            Stop Desk {order.customer.stopDeskAgency.code}
                          </span>
                        )}
                      </span>
                    </p>
                  </div>

                  <div className="bg-slate-50 rounded-2xl p-3 space-y-1.5">
                    <p className="text-xs font-bold text-slate-500 uppercase">Articles</p>
                    {order.items.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-slate-800">
                        <span>
                          <strong>{item.quantity}x</strong> {item.name}
                          {item.selectedSize ? ` (${item.selectedSize})` : ""}
                          {item.selectedColor ? ` [${item.selectedColor}]` : ""}
                        </span>
                        <span className="font-bold">
                          {item.itemTotal.toLocaleString("fr-FR")} DA
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom Actions: Status + NOEST Push / Tracking + Delete */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    <select
                      value={order.status}
                      disabled={updatingStatusId === orderId}
                      onChange={(e) =>
                        handleStatusChange(orderId, e.target.value as Order["status"])
                      }
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                    >
                      <option value="en attente">En attente</option>
                      <option value="confirmée">Confirmée</option>
                      <option value="expédiée">Expédiée</option>
                      <option value="livrée">Livrée</option>
                      <option value="annulée">Annulée</option>
                    </select>

                    <button
                      onClick={() => setSelectedOrder(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-slate-700 bg-slate-100 hover:bg-slate-200 text-xs font-bold transition-colors"
                      title="Voir les détails complets"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Détails</span>
                    </button>

                    <button
                      onClick={() => handleDeleteOrder(orderId, order.orderNumber)}
                      disabled={deletingId === orderId}
                      className="p-2 rounded-xl text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors"
                      title="Supprimer la commande"
                    >
                      {deletingId === orderId ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* NOEST Express Action */}
                  <div className="flex flex-wrap items-center gap-2">
                    {hasTracking ? (
                      <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
                        <span className="text-xs font-bold text-emerald-800">
                          NOEST: <span className="font-mono">{order.noest?.tracking}</span>
                        </span>
                        {order.noest?.status && (
                          <span className="text-[11px] bg-white px-2 py-0.5 rounded-md border border-emerald-200 text-emerald-700 font-semibold">
                            {order.noest.status}
                          </span>
                        )}
                        <button
                          onClick={() => handleRefreshTracking(orderId)}
                          disabled={refreshingId === orderId}
                          className="p-1 text-emerald-700 hover:bg-emerald-100 rounded-lg"
                          title="Actualiser le statut NOEST"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              refreshingId === orderId ? "animate-spin" : ""
                            }`}
                          />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => handlePushToNoest(orderId)}
                        disabled={pushingId === orderId}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-xs font-bold shadow-sm transition-all active:scale-95"
                      >
                        {pushingId === orderId ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Envoyer vers NOEST Express</span>
                      </button>
                    )}
                  </div>
                </div>

                {order.noest?.error && !hasTracking && (
                  <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
                    Erreur NOEST : {order.noest.error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <span className="font-mono font-extrabold text-sm bg-slate-100 px-3 py-1 rounded-lg text-slate-900">
                  #{selectedOrder.orderNumber}
                </span>
                <p className="text-xs text-slate-400 mt-1.5">
                  {selectedOrder.createdAt
                    ? new Date(selectedOrder.createdAt).toLocaleString("fr-FR")
                    : ""}
                </p>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-50 rounded-2xl p-4 space-y-1.5">
                <p className="text-xs font-bold text-slate-500 uppercase">Client</p>
                <p className="font-bold text-slate-900">{selectedOrder.customer.fullName}</p>
                <p className="text-slate-700 font-mono text-xs">{selectedOrder.customer.phone}</p>
                <p className="text-xs text-slate-600">
                  {selectedOrder.customer.wilayaName} — {selectedOrder.customer.commune}
                </p>
                <p className="text-xs text-slate-600">{selectedOrder.customer.address}</p>
                {selectedOrder.customer.note && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-2 flex items-start gap-1.5">
                    <FileText className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                    <span>{selectedOrder.customer.note}</span>
                  </p>
                )}
              </div>

              <div className="bg-slate-50 rounded-2xl p-4 space-y-1.5">
                <p className="text-xs font-bold text-slate-500 uppercase">Livraison &amp; Totaux</p>
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  {selectedOrder.deliveryMode === "bureau" ? (
                    <Building className="w-3.5 h-3.5 text-blue-600" />
                  ) : (
                    <Truck className="w-3.5 h-3.5 text-blue-600" />
                  )}
                  <span>
                    {selectedOrder.deliveryMode === "bureau"
                      ? "Stop Desk (NOEST Express)"
                      : "À domicile (NOEST Express)"}
                  </span>
                </p>
                {selectedOrder.customer.stopDeskAgency && (
                  <p className="text-xs text-slate-600">
                    Agence {selectedOrder.customer.stopDeskAgency.code} :{" "}
                    {selectedOrder.customer.stopDeskAgency.name}
                    <br />
                    {selectedOrder.customer.stopDeskAgency.address}
                  </p>
                )}
                <div className="pt-2 border-t border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Sous-total :</span>
                    <span className="font-bold">{selectedOrder.subtotal.toLocaleString("fr-FR")} DA</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Livraison :</span>
                    <span className="font-bold">{selectedOrder.shippingFee.toLocaleString("fr-FR")} DA</span>
                  </div>
                  <div className="flex justify-between text-sm pt-1 border-t border-slate-200">
                    <span className="font-extrabold text-slate-900">Total :</span>
                    <span className="font-black text-blue-600">
                      {selectedOrder.total.toLocaleString("fr-FR")} DA
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-500 uppercase">
                Produits commandés ({selectedOrder.items.length})
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center gap-3 bg-white">
                    {item.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-12 rounded-xl object-contain bg-slate-50 border border-slate-200 flex-shrink-0"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} × {item.price.toLocaleString("fr-FR")} DA
                        {item.selectedSize ? ` • Taille: ${item.selectedSize}` : ""}
                        {item.selectedColor ? ` • Couleur: ${item.selectedColor}` : ""}
                      </p>
                    </div>
                    <span className="font-extrabold text-sm text-slate-900">
                      {item.itemTotal.toLocaleString("fr-FR")} DA
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
