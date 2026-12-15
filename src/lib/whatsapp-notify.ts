import { Order } from "./types";
import { generateWhatsAppMessage } from "./whatsapp";
import { connectToDatabase } from "./mongodb";
import { SettingModel } from "@/models/Setting";

export async function getWhatsAppNotifyConfig(): Promise<{
  phone: string;
  apiKey: string;
}> {
  await connectToDatabase();
  const settings = await SettingModel.findOne({ key: "store_settings" }).lean();

  const phone =
    (settings?.whatsappNotifyPhone && settings.whatsappNotifyPhone.trim()) ||
    process.env.WHATSAPP_NOTIFY_PHONE?.trim() ||
    process.env.NEXT_PUBLIC_WHATSAPP_PHONE?.trim() ||
    "213555460770";

  const apiKey =
    (settings?.callmebotApiKey && settings.callmebotApiKey.trim()) ||
    process.env.WHATSAPP_CALLMEBOT_APIKEY?.trim() ||
    "";

  return {
    phone: phone.replace(/[^0-9]/g, ""),
    apiKey,
  };
}

export async function sendCallMeBotMessage(
  phone: string,
  apiKey: string,
  text: string
): Promise<{ success: boolean; error?: string }> {
  const cleanPhone = phone.replace(/[^0-9]/g, "");
  if (!cleanPhone || !apiKey) {
    return {
      success: false,
      error: "Numéro WhatsApp ou clé API CallMeBot manquante.",
    };
  }

  try {
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
      cleanPhone
    )}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, { method: "GET" });
    const body = await res.text().catch(() => "");

    if (!res.ok) {
      return {
        success: false,
        error: `Erreur CallMeBot HTTP ${res.status}: ${body.slice(0, 120)}`,
      };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erreur réseau CallMeBot.",
    };
  }
}

export async function sendServerWhatsAppOrder(
  order: Order,
  lang: "fr" | "ar" = "fr"
): Promise<{ sent: boolean; error?: string }> {
  try {
    const { phone, apiKey } = await getWhatsAppNotifyConfig();
    if (!apiKey) {
      return { sent: false, error: "CallMeBot API key non configurée." };
    }

    const message = generateWhatsAppMessage(order, lang);
    const result = await sendCallMeBotMessage(phone, apiKey, message);
    return { sent: result.success, error: result.error };
  } catch (err) {
    console.error("Server WhatsApp notification error:", err);
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Erreur notification WhatsApp.",
    };
  }
}
