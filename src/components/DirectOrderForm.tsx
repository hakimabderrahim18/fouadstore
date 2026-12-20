"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Phone,
  MapPin,
  Truck,
  Building,
  FileText,
  Loader2,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import { Product, DeliveryMode } from "@/lib/types";
import { ALGERIA_WILAYAS } from "@/lib/algeria-data";
import { useLanguage } from "@/context/LanguageContext";
import { trackPurchase } from "@/lib/meta-pixel";

interface DirectOrderFormProps {
  product: Product;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
  unitPrice: number;
}

export default function DirectOrderForm({
  product,
  quantity,
  selectedSize,
  selectedColor,
  unitPrice,
}: DirectOrderFormProps) {
  const router = useRouter();
  const { lang, t } = useLanguage();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [wilayaCode, setWilayaCode] = useState("16");
  const [commune, setCommune] = useState(
    ALGERIA_WILAYAS.find((w) => w.code === "16")?.communes?.[0] || "Alger-Centre"
  );
  const [isCustomCommune, setIsCustomCommune] = useState(false);
  const [customCommune, setCustomCommune] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("domicile");
  const [selectedAgencyIndex, setSelectedAgencyIndex] = useState<number>(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formErrorMessage, setFormErrorMessage] = useState("");

  const selectedWilaya = useMemo(() => {
    return ALGERIA_WILAYAS.find((w) => w.code === wilayaCode) || ALGERIA_WILAYAS[15];
  }, [wilayaCode]);

  const selectedAgency = useMemo(() => {
    if (!selectedWilaya.stopDeskAgencies || selectedWilaya.stopDeskAgencies.length === 0) {
      return undefined;
    }
    return selectedWilaya.stopDeskAgencies[selectedAgencyIndex] || selectedWilaya.stopDeskAgencies[0];
  }, [selectedWilaya, selectedAgencyIndex]);

  const subtotal = unitPrice * quantity;
  const shippingFee =
    deliveryMode === "bureau"
      ? selectedWilaya.deskDeliveryFee
      : selectedWilaya.homeDeliveryFee;
  const grandTotal = subtotal + shippingFee;

  const handleWilayaChange = (code: string) => {
    setWilayaCode(code);
    const targetW = ALGERIA_WILAYAS.find((w) => w.code === code);
    setCommune(targetW?.communes?.[0] || "");
    setIsCustomCommune(false);
    setCustomCommune("");
    setSelectedAgencyIndex(0);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!fullName.trim()) {
      errs.fullName = t.requiredField;
    }
    const cleanPhone = phone.trim().replace(/[\s.-]/g, "");
    if (!cleanPhone) {
      errs.phone = t.requiredField;
    } else if (cleanPhone.length < 8) {
      errs.phone = t.invalidPhone;
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      const missingList: string[] = [];
      if (errs.fullName) missingList.push(lang === "ar" ? "الاسم الكامل" : "Nom et Prénom");
      if (errs.phone) missingList.push(lang === "ar" ? "رقم الهاتف" : "Numéro de téléphone");
      setFormErrorMessage(
        lang === "ar"
          ? `يرجى إدخال: ${missingList.join(" و ")}`
          : `Veuillez renseigner : ${missingList.join(" et ")}`
      );
      return false;
    }
    setFormErrorMessage("");
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setFormErrorMessage("");

    try {
      const effectiveCommune =
        (isCustomCommune ? customCommune.trim() : commune.trim()) ||
        (selectedWilaya.communes?.[0] ||
          (lang === "ar" ? selectedWilaya.nameAr : selectedWilaya.name));

      const effectiveAddress =
        deliveryMode === "bureau"
          ? selectedAgency
            ? `Stop Desk NOEST - ${selectedAgency.name} (${selectedAgency.address})`
            : "Stop Desk (NOEST Express)"
          : address.trim() || (lang === "ar" ? selectedWilaya.nameAr : selectedWilaya.name);

      const displayName = lang === "ar" && product.nameAr ? product.nameAr : product.name;

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer: {
            fullName: fullName.trim(),
            phone: phone.trim(),
            wilayaCode: selectedWilaya.code,
            wilayaName: lang === "ar" ? selectedWilaya.nameAr : selectedWilaya.name,
            commune: effectiveCommune,
            address: effectiveAddress,
            stopDeskAgency: deliveryMode === "bureau" ? selectedAgency : undefined,
            note: note.trim(),
          },
          deliveryMode,
          items: [
            {
              productId: product._id,
              name: displayName,
              price: unitPrice,
              quantity,
              selectedSize,
              selectedColor,
              image: product.images?.[0] || "/placeholder.png",
              itemTotal: subtotal,
            },
          ],
          subtotal,
          shippingFee,
          total: grandTotal,
          lang,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Erreur lors de l'enregistrement de la commande.");
      }

      const orderNumber = data.order.orderNumber;
      trackPurchase({
        orderNumber,
        items: [{ productId: product._id, quantity }],
        total: grandTotal,
      });

      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(`fouadstore_order_${orderNumber}`, JSON.stringify(data.order));
        } catch {
          // Ignore storage quota errors
        }
      }

      router.push(`/confirmation/${orderNumber}`);
    } catch (err) {
      setFormErrorMessage(
        err instanceof Error ? err.message : "Une erreur inattendue est survenue."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      id="direct-order-form"
      onSubmit={handleSubmit}
      className="bg-slate-50/80 rounded-2xl p-4 sm:p-5 border-2 border-blue-200 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-blue-100 pb-2.5">
        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span>
            {lang === "ar"
              ? "استمارة الطلب السريع (الدفع عند الاستلام)"
              : "Commander directement (Paiement à la livraison)"}
          </span>
        </h3>
      </div>

      {/* Full Name & Phone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
            {t.fullName} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (errors.fullName) setErrors((p) => ({ ...p, fullName: "" }));
              }}
              placeholder={t.fullNamePlaceholder}
              className={`w-full pl-9 pr-3 py-2.5 rounded-xl border bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                errors.fullName
                  ? "border-rose-400 focus:ring-rose-500/20"
                  : "border-slate-200 focus:border-blue-600 focus:ring-blue-500/20"
              }`}
            />
          </div>
          {errors.fullName && (
            <p className="mt-1 text-[11px] text-rose-500 font-semibold">{errors.fullName}</p>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
            {t.phone} <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((p) => ({ ...p, phone: "" }));
              }}
              placeholder={t.phonePlaceholder}
              className={`w-full pl-9 pr-3 py-2.5 rounded-xl border bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                errors.phone
                  ? "border-rose-400 focus:ring-rose-500/20"
                  : "border-slate-200 focus:border-blue-600 focus:ring-blue-500/20"
              }`}
            />
          </div>
          {errors.phone && (
            <p className="mt-1 text-[11px] text-rose-500 font-semibold">{errors.phone}</p>
          )}
        </div>
      </div>

      {/* Wilaya & Commune */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
            {t.wilaya} <span className="text-rose-500">*</span>
          </label>
          <select
            value={wilayaCode}
            onChange={(e) => handleWilayaChange(e.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-blue-600"
          >
            {ALGERIA_WILAYAS.map((w) => (
              <option key={w.code} value={w.code}>
                {lang === "ar" ? w.nameAr : w.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-700 mb-1">
            {t.commune} <span className="text-rose-500">*</span>
          </label>
          <select
            value={isCustomCommune ? "__autre__" : commune}
            onChange={(e) => {
              const val = e.target.value;
              if (val === "__autre__") {
                setIsCustomCommune(true);
              } else {
                setIsCustomCommune(false);
                setCommune(val);
              }
            }}
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-blue-600"
          >
            {selectedWilaya.communes?.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="__autre__">
              {lang === "ar"
                ? "✍️ بلدية أو قرية أخرى..."
                : "✍️ Autre commune / village..."}
            </option>
          </select>
          {isCustomCommune && (
            <input
              type="text"
              value={customCommune}
              onChange={(e) => setCustomCommune(e.target.value)}
              placeholder={
                lang === "ar" ? "اكتب اسم بلديتك..." : "Nom de votre commune..."
              }
              className="mt-2 w-full px-3 py-2 rounded-xl border border-blue-400 bg-white text-sm focus:outline-none"
            />
          )}
        </div>
      </div>

      {/* Delivery Mode */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => setDeliveryMode("domicile")}
          className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
            deliveryMode === "domicile"
              ? "border-blue-600 bg-blue-50 text-blue-900"
              : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <Truck className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <div className="min-w-0">
            <span className="block text-xs font-bold truncate">{t.homeDelivery}</span>
            <span className="block text-[11px] font-extrabold text-blue-600">
              {selectedWilaya.homeDeliveryFee.toLocaleString("fr-FR")} {t.currency}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDeliveryMode("bureau")}
          className={`p-3 rounded-xl border-2 text-left transition-all flex items-center gap-2.5 ${
            deliveryMode === "bureau"
              ? "border-blue-600 bg-blue-50 text-blue-900"
              : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <Building className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <div className="min-w-0">
            <span className="block text-xs font-bold truncate">Stop Desk</span>
            <span className="block text-[11px] font-extrabold text-blue-600">
              {selectedWilaya.deskDeliveryFee.toLocaleString("fr-FR")} {t.currency}
            </span>
          </div>
        </button>
      </div>

      {/* Stop Desk Agency selector OR Address */}
      {deliveryMode === "bureau" &&
      selectedWilaya.stopDeskAgencies &&
      selectedWilaya.stopDeskAgencies.length > 0 ? (
        <div className="bg-white rounded-xl p-3 border border-blue-200 space-y-2 text-xs">
          {selectedWilaya.stopDeskAgencies.length > 1 ? (
            <select
              value={selectedAgencyIndex}
              onChange={(e) => setSelectedAgencyIndex(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 font-semibold text-slate-800"
            >
              {selectedWilaya.stopDeskAgencies.map((ag, idx) => (
                <option key={ag.code || idx} value={idx}>
                  {ag.code ? `[${ag.code}] ` : ""}
                  {ag.name}
                </option>
              ))}
            </select>
          ) : null}
          {selectedAgency && (
            <p className="text-slate-600">
              <strong className="text-slate-900">{selectedAgency.name}</strong> —{" "}
              {selectedAgency.address}
            </p>
          )}
        </div>
      ) : deliveryMode === "domicile" ? (
        <div className="relative">
          <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={t.addressPlaceholder}
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:border-blue-600"
          />
        </div>
      ) : null}

      {/* Optional Note */}
      <div className="relative">
        <FileText className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t.notePlaceholder}
          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-blue-600"
        />
      </div>

      {/* Price Recap */}
      <div className="bg-white rounded-xl p-3.5 border border-slate-200 space-y-1.5 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>{t.subtotal} ({quantity}x) :</span>
          <span className="font-bold text-slate-900">
            {subtotal.toLocaleString("fr-FR")} {t.currency}
          </span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>{t.deliveryFee} (NOEST) :</span>
          <span className="font-bold text-slate-900">
            {shippingFee.toLocaleString("fr-FR")} {t.currency}
          </span>
        </div>
        <div className="flex justify-between items-baseline pt-1.5 border-t border-slate-100 text-sm">
          <span className="font-extrabold text-slate-900">{t.total} :</span>
          <span className="font-black text-lg text-blue-600">
            {grandTotal.toLocaleString("fr-FR")} {t.currency}
          </span>
        </div>
      </div>

      {formErrorMessage && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{formErrorMessage}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3.5 px-5 rounded-xl font-extrabold text-sm sm:text-base bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all active:scale-[0.98]"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>{t.processing}</span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-5 h-5" />
            <span>{t.confirmOrder}</span>
          </>
        )}
      </button>
    </form>
  );
}
