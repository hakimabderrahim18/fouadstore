"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Truck,
  Building,
  User,
  Phone,
  MapPin,
  FileText,
  Loader2,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  ShoppingBag,
  MessageCircle,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useLanguage } from "@/context/LanguageContext";
import { ALGERIA_WILAYAS } from "@/lib/algeria-data";
import { DeliveryMode } from "@/lib/types";
import { trackInitiateCheckout, trackPurchase } from "@/lib/meta-pixel";

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, subtotal, clearCart } = useCart();
  const { lang, t } = useLanguage();

  // Customer Form state
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [wilayaCode, setWilayaCode] = useState("16"); // Default Alger
  const [commune, setCommune] = useState(
    ALGERIA_WILAYAS.find((w) => w.code === "16")?.communes?.[0] || "Alger-Centre"
  );
  const [isCustomCommune, setIsCustomCommune] = useState(false);
  const [customCommune, setCustomCommune] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("domicile");
  const [selectedAgencyIndex, setSelectedAgencyIndex] = useState<number>(0);

  // Status & Validation
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [targetWhatsappUrl, setTargetWhatsappUrl] = useState("");
  const [formErrorMessage, setFormErrorMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");

  // Selected Wilaya
  const selectedWilaya = useMemo(() => {
    return ALGERIA_WILAYAS.find((w) => w.code === wilayaCode) || ALGERIA_WILAYAS[15]; // Default Alger
  }, [wilayaCode]);

  // Selected Stop Desk Agency (if bureau mode)
  const selectedAgency = useMemo(() => {
    if (!selectedWilaya.stopDeskAgencies || selectedWilaya.stopDeskAgencies.length === 0) {
      return undefined;
    }
    return selectedWilaya.stopDeskAgencies[selectedAgencyIndex] || selectedWilaya.stopDeskAgencies[0];
  }, [selectedWilaya, selectedAgencyIndex]);

  // Dynamic Shipping Fee based on wilaya & mode (NOEST Express official tariff)
  const shippingFee = useMemo(() => {
    if (!selectedWilaya) return 500;
    return deliveryMode === "bureau"
      ? selectedWilaya.deskDeliveryFee
      : selectedWilaya.homeDeliveryFee;
  }, [selectedWilaya, deliveryMode]);

  const grandTotal = subtotal + shippingFee;
  const hasTrackedCheckoutRef = useRef(false);

  useEffect(() => {
    if (cart.length > 0 && !hasTrackedCheckoutRef.current) {
      hasTrackedCheckoutRef.current = true;
      trackInitiateCheckout(
        cart.map((item) => ({ id: item.productId, quantity: item.quantity })),
        grandTotal
      );
    }
  }, [cart, grandTotal]);

  // Handle Wilaya change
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

      const msg =
        lang === "ar"
          ? `يرجى إدخال: ${missingList.join(" و ")}`
          : `Veuillez renseigner : ${missingList.join(" et ")}`;

      setFormErrorMessage(msg);

      // Smooth scroll to first error field
      const firstKey = Object.keys(errs)[0];
      const el = document.getElementById(`field-${firstKey}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        el.focus();
      }
      return false;
    }

    setFormErrorMessage("");
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    setFormErrorMessage("");

    if (cart.length === 0) {
      setServerError(t.cartEmpty);
      setFormErrorMessage(t.cartEmpty);
      return;
    }

    if (!validate()) {
      return;
    }

    setIsSubmitting(true);

    try {
      // Smart fallbacks for Algerian e-commerce convenience
      const effectiveCommune =
        (isCustomCommune ? customCommune.trim() : commune.trim()) ||
        (selectedWilaya.communes && selectedWilaya.communes.length > 0
          ? selectedWilaya.communes[0]
          : lang === "ar"
          ? selectedWilaya.nameAr
          : selectedWilaya.name);

      const effectiveAddress =
        deliveryMode === "bureau"
          ? selectedAgency
            ? `Stop Desk NOEST - ${selectedAgency.name} (${selectedAgency.address})`
            : lang === "ar"
            ? "استلام من مكتب التوصيل Stop Desk (NOEST Express)"
            : "Récupération Stop Desk (NOEST Express)"
          : address.trim() || (lang === "ar" ? selectedWilaya.nameAr : selectedWilaya.name);

      const response = await fetch("/api/orders", {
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
          items: cart.map((item) => ({
            productId: item.productId,
            name: lang === "ar" && item.nameAr ? item.nameAr : item.name,
            price: item.effectivePrice,
            quantity: item.quantity,
            selectedSize: item.selectedSize,
            selectedColor: item.selectedColor,
            image: item.image,
            itemTotal: item.effectivePrice * item.quantity,
          })),
          subtotal,
          shippingFee,
          total: grandTotal,
          lang,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Erreur lors de l'enregistrement de la commande.");
      }

      // Order created successfully!
      const orderNumber = data.order.orderNumber;
      const whatsappUrl = data.whatsappUrl;

      trackPurchase({
        orderNumber,
        items: cart.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        total: grandTotal,
      });

      // Clear the cart
      clearCart();
      setTargetWhatsappUrl(whatsappUrl);
      setIsRedirecting(true);

      // Pre-set history so browser Back button will return to confirmation page
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", `/confirmation/${orderNumber}`);
        // Immediately redirect to WhatsApp with the pre-filled order message
        window.location.href = whatsappUrl;
      }
    } catch (err: unknown) {
      console.error("Order submission failed:", err);
      const msg = err instanceof Error ? err.message : "Une erreur inattendue est survenue.";
      setServerError(msg);
      setFormErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="w-20 h-20 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">{t.cartEmpty}</h2>
        <p className="text-slate-500 mb-6">{t.cartEmptySubtitle}</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-slate-900 text-white font-bold"
        >
          {lang === "ar" ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.discoverProducts}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 mb-2"
        >
          {lang === "ar" ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.continueShopping}</span>
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {t.checkoutTitle}
        </h1>
      </div>

      {serverError && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="text-sm font-medium">{serverError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Form: Customer & Delivery Details */}
        <div className="lg:col-span-7 space-y-6">
          {/* Customer info card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-4">
              <User className="w-5 h-5 text-blue-600" />
              <span>{t.customerInfo}</span>
            </h2>

            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                {t.fullName} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="field-fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.fullNamePlaceholder}
                  className={`w-full px-4 py-3 rounded-xl border bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:ring-2 transition-all ${
                    errors.fullName
                      ? "border-rose-400 focus:ring-rose-500/20"
                      : "border-slate-200 focus:border-blue-600 focus:ring-blue-500/20"
                  }`}
                />
              </div>
              {errors.fullName && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.fullName}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                {t.phone} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Phone className="w-4 h-4" />
                </div>
                <input
                  id="field-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  dir="ltr"
                  className={`w-full pl-10 pr-4 py-3 rounded-xl border bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:ring-2 transition-all ${
                    errors.phone
                      ? "border-rose-400 focus:ring-rose-500/20"
                      : "border-slate-200 focus:border-blue-600 focus:ring-blue-500/20"
                  }`}
                />
              </div>
              {errors.phone ? (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.phone}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-400">
                  {lang === "ar"
                    ? "يرجى إدخال رقم هاتف شغال للتأكيد (مثال: 0555460770)"
                    : "Numéro joignable pour confirmation (ex: 0555 46 07 70)"}
                </p>
              )}
            </div>

            {/* Wilaya & Commune */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  {t.wilaya} <span className="text-rose-500">*</span>
                </label>
                <select
                  value={wilayaCode}
                  onChange={(e) => handleWilayaChange(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition-all"
                >
                  {ALGERIA_WILAYAS.map((w) => (
                    <option key={w.code} value={w.code}>
                      {lang === "ar" ? w.nameAr : w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  {t.commune} <span className="text-rose-500">*</span>
                </label>
                <div className="space-y-2">
                  <select
                    id="field-commune"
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
                    className={`w-full px-4 py-3 rounded-xl border bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:ring-2 transition-all cursor-pointer ${
                      errors.commune
                        ? "border-rose-400 focus:ring-rose-500/20"
                        : "border-slate-200 focus:border-blue-600 focus:ring-blue-500/20"
                    }`}
                  >
                    {selectedWilaya.communes && selectedWilaya.communes.length > 0 ? (
                      selectedWilaya.communes.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))
                    ) : (
                      <option value={lang === "ar" ? selectedWilaya.nameAr : selectedWilaya.name}>
                        {lang === "ar" ? selectedWilaya.nameAr : selectedWilaya.name}
                      </option>
                    )}
                    <option value="__autre__">
                      {lang === "ar"
                        ? "✍️ بلدية أو قرية أخرى (كتابة يدوية)..."
                        : "✍️ Autre commune / village (saisie libre)..."}
                    </option>
                  </select>

                  {isCustomCommune && (
                    <input
                      type="text"
                      value={customCommune}
                      onChange={(e) => setCustomCommune(e.target.value)}
                      placeholder={
                        lang === "ar"
                          ? "اكتب اسم بلديتك أو منطقتك هنا..."
                          : "Écrivez le nom de votre commune ou village..."
                      }
                      autoFocus
                      className="w-full px-4 py-2.5 rounded-xl border border-blue-400 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 shadow-sm"
                    />
                  )}
                </div>
                {errors.commune && (
                  <p className="mt-1 text-xs text-rose-500 font-medium">{errors.commune}</p>
                )}
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                {t.address} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <div className="absolute top-3.5 left-3.5 text-slate-400 pointer-events-none">
                  <MapPin className="w-4 h-4" />
                </div>
                <textarea
                  id="field-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t.addressPlaceholder}
                  rows={2}
                  className={`w-full pl-10 pr-4 py-3 rounded-xl border bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:ring-2 transition-all ${
                    errors.address
                      ? "border-rose-400 focus:ring-rose-500/20"
                      : "border-slate-200 focus:border-blue-600 focus:ring-blue-500/20"
                  }`}
                />
              </div>
              {errors.address && (
                <p className="mt-1 text-xs text-rose-500 font-medium">{errors.address}</p>
              )}
            </div>

            {/* Note optionnelle */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                {t.note}
              </label>
              <div className="relative">
                <div className="absolute top-3.5 left-3.5 text-slate-400 pointer-events-none">
                  <FileText className="w-4 h-4" />
                </div>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t.notePlaceholder}
                  rows={2}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-900 text-sm focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20 transition-all"
                />
              </div>
            </div>
          </div>

          {/* Delivery Mode Choice */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-4">
              <Truck className="w-5 h-5 text-blue-600" />
              <span>{t.deliveryMode}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Domicile option */}
              <div
                onClick={() => setDeliveryMode("domicile")}
                className={`cursor-pointer p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 ${
                  deliveryMode === "domicile"
                    ? "border-blue-600 bg-blue-50/40 ring-2 ring-blue-500/20"
                    : "border-slate-200 bg-slate-50/30 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">
                        {t.homeDelivery}
                      </h3>
                      <p className="text-xs text-slate-500">{t.homeDeliveryDesc}</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="deliveryMode"
                    checked={deliveryMode === "domicile"}
                    onChange={() => setDeliveryMode("domicile")}
                    className="w-4 h-4 text-blue-600 mt-1"
                  />
                </div>
                <div className="pt-2 border-t border-slate-200/60 flex justify-between items-baseline">
                  <span className="text-xs text-slate-500">{t.deliveryFee}</span>
                  <span className="font-extrabold text-base text-blue-600">
                    {selectedWilaya.homeDeliveryFee.toLocaleString("fr-FR")} {t.currency}
                  </span>
                </div>
              </div>

              {/* Bureau option */}
              <div
                onClick={() => setDeliveryMode("bureau")}
                className={`cursor-pointer p-4 rounded-2xl border-2 transition-all flex flex-col justify-between gap-3 ${
                  deliveryMode === "bureau"
                    ? "border-purple-600 bg-purple-50/40 ring-2 ring-purple-500/20"
                    : "border-slate-200 bg-slate-50/30 hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center">
                      <Building className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">
                        {t.deskDelivery}
                      </h3>
                      <p className="text-xs text-slate-500">Stop Desk NOEST Express</p>
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="deliveryMode"
                    checked={deliveryMode === "bureau"}
                    onChange={() => setDeliveryMode("bureau")}
                    className="w-4 h-4 text-purple-600 mt-1"
                  />
                </div>
                <div className="pt-2 border-t border-slate-200/60 flex justify-between items-baseline">
                  <span className="text-xs text-slate-500">{t.deliveryFee}</span>
                  <span className="font-extrabold text-base text-purple-600">
                    {selectedWilaya.deskDeliveryFee.toLocaleString("fr-FR")} {t.currency}
                  </span>
                </div>
              </div>
            </div>

            {/* Stop Desk Agency Details Card */}
            {deliveryMode === "bureau" && (
              <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-3 animate-in fade-in duration-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-purple-900 font-bold text-xs sm:text-sm">
                    <Building className="w-4 h-4 text-purple-600 flex-shrink-0" />
                    <span>
                      {lang === "ar"
                        ? "مكتب استلام الطرد (Stop Desk NOEST Express) :"
                        : "Agence de retrait du colis (Stop Desk NOEST Express) :"}
                    </span>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-purple-200 text-purple-800">
                    NOEST
                  </span>
                </div>

                {/* Multiple agencies dropdown if available */}
                {selectedWilaya.stopDeskAgencies && selectedWilaya.stopDeskAgencies.length > 1 && (
                  <div>
                    <label className="block text-xs font-semibold text-purple-800 mb-1">
                      {lang === "ar" ? "اختر وكالة الاستلام :" : "Choisissez l'agence de retrait :"}
                    </label>
                    <select
                      value={selectedAgencyIndex}
                      onChange={(e) => setSelectedAgencyIndex(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-purple-200 bg-white text-xs sm:text-sm text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                    >
                      {selectedWilaya.stopDeskAgencies.map((agency, idx) => (
                        <option key={idx} value={idx}>
                          {agency.code ? `[${agency.code}] ` : ""}{lang === "ar" && agency.nameAr ? agency.nameAr : agency.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Agency address & contact details */}
                {selectedAgency ? (
                  <div className="bg-white p-3.5 rounded-xl border border-purple-100 text-xs text-slate-700 space-y-1.5 shadow-xs">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                      <span>{lang === "ar" && selectedAgency.nameAr ? selectedAgency.nameAr : selectedAgency.name}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-purple-600 flex-shrink-0 mt-0.5" />
                      <span>{selectedAgency.address}</span>
                    </div>
                    {selectedAgency.phone && (
                      <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                        <Phone className="w-3.5 h-3.5 text-purple-600 flex-shrink-0" />
                        <span dir="ltr">{selectedAgency.phone}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-white p-3.5 rounded-xl border border-purple-100 text-xs text-slate-600">
                    {lang === "ar"
                      ? `سيتم تحويل الطرد إلى المكتب الرئيسي لشركة NOEST بولاية ${selectedWilaya.nameAr}.`
                      : `Le colis sera disponible au bureau principal NOEST Express de la Wilaya de ${selectedWilaya.name}.`}
                  </div>
                )}

                <p className="text-[11px] text-purple-700/80">
                  ℹ️ {lang === "ar"
                    ? "سيتصل بكم مندوب NOEST Express أو يرسل لكم رسالة فور وصول الطرد إلى الوكالة لتستلموه."
                    : "L'agent NOEST Express vous appellera ou vous enverra un SMS dès l'arrivée du colis en agence."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Summary & Validation Button */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 sticky top-24">
            <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-4">
              {t.orderSummary} ({cart.length})
            </h2>

            {/* Items list */}
            <div className="max-h-72 overflow-y-auto space-y-3 divide-y divide-slate-100 pr-1">
              {cart.map((item) => (
                <div key={item.key} className="pt-3 first:pt-0 flex items-center gap-3">
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
                      {lang === "ar" && item.nameAr ? item.nameAr : item.name}
                    </h4>
                    <p className="text-xs text-slate-500">
                      {item.quantity} × {item.effectivePrice.toLocaleString("fr-FR")}{" "}
                      {t.currency}
                      {item.selectedSize && ` • ${item.selectedSize}`}
                      {item.selectedColor && ` • ${item.selectedColor}`}
                    </p>
                  </div>
                  <span className="font-bold text-xs sm:text-sm text-slate-900">
                    {(item.effectivePrice * item.quantity).toLocaleString("fr-FR")}{" "}
                    {t.currency}
                  </span>
                </div>
              ))}
            </div>

            {/* Calculations */}
            <div className="border-t border-slate-100 pt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t.subtotal}</span>
                <span className="font-bold text-slate-900">
                  {subtotal.toLocaleString("fr-FR")} {t.currency}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t.shipping} ({deliveryMode === "domicile" ? "Domicile" : "Bureau"})</span>
                <span className="font-bold text-slate-900">
                  {shippingFee.toLocaleString("fr-FR")} {t.currency}
                </span>
              </div>
            </div>

            {/* Grand Total */}
            <div className="border-t border-slate-200 pt-4 flex justify-between items-baseline">
              <span className="font-bold text-base text-slate-900">{t.total}</span>
              <div className="text-right">
                <span className="font-extrabold text-2xl text-blue-600">
                  {grandTotal.toLocaleString("fr-FR")} {t.currency}
                </span>
                <span className="block text-xs text-slate-400">
                  {lang === "ar" ? "الدفع نقداً عند الاستلام" : "Paiement en espèces à la livraison"}
                </span>
              </div>
            </div>

            {/* Direct Error Notice above Submit Button */}
            {(formErrorMessage || serverError) && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-bold flex items-start gap-2.5 animate-in fade-in duration-200 shadow-xs">
                <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600 mt-0.5" />
                <span>{formErrorMessage || serverError}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 px-6 rounded-2xl font-extrabold text-base bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-600/25 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>{t.processing}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5" />
                  <span>{t.confirmOrder}</span>
                </>
              )}
            </button>

            {/* Trust badge */}
            <p className="text-center text-xs text-slate-400">
              🔒 {lang === "ar"
                ? "معلوماتكم محمية ومضمونة. لا يتم الدفع إلا بعد استلام المنتج."
                : "Vos informations sont sécurisées. Paiement uniquement à la livraison."}
            </p>
          </div>
        </div>
      </form>

      {/* WhatsApp Auto-Redirect Overlay */}
      {isRedirecting && (
        <div className="fixed inset-0 z-50 bg-slate-900/85 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-5 ring-8 ring-emerald-500/10 animate-pulse">
            <MessageCircle className="w-10 h-10 fill-emerald-500 text-white" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white mb-2">
            {lang === "ar" ? "تم تسجيل طلبكم بنجاح !" : "Commande enregistrée avec succès !"}
          </h2>
          <p className="text-emerald-300 text-sm sm:text-base font-semibold max-w-md mb-6">
            {lang === "ar"
              ? "جاري تحويلكم تلقائياً إلى تطبيق واتساب لإرسال الطلب لمحل الإخوة زبوج..."
              : "Redirection automatique vers WhatsApp pour envoyer votre commande aux Frères Zeboudj..."}
          </p>
          <div className="flex items-center gap-2 text-white/80 text-sm mb-6">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
            <span>{lang === "ar" ? "يرجى الانتظار..." : "Veuillez patienter..."}</span>
          </div>

          {targetWhatsappUrl && (
            <a
              href={targetWhatsappUrl}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-lg shadow-emerald-600/30 transition-all active:scale-95"
            >
              <MessageCircle className="w-4 h-4 fill-white" />
              <span>
                {lang === "ar" ? "اضغط هنا إذا لم يفتح واتساب تلقائياً" : "Cliquez ici si WhatsApp ne s'ouvre pas"}
              </span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}
