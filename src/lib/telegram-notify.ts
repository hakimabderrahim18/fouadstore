import { Order } from "./types";
import { connectToDatabase } from "./mongodb";
import { SettingModel } from "@/models/Setting";

function escapeHtml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function getTelegramConfig(): Promise<{
  botToken: string;
  chatId: string;
}> {
  await connectToDatabase();
  const settings = await SettingModel.findOne({ key: "store_settings" }).lean();

  const botToken =
    (settings?.telegramBotToken && settings.telegramBotToken.trim()) ||
    process.env.TELEGRAM_BOT_TOKEN?.trim() ||
    "";

  const chatId =
    (settings?.telegramChatId && settings.telegramChatId.trim()) ||
    process.env.TELEGRAM_CHAT_ID?.trim() ||
    "";

  return { botToken, chatId };
}

export async function sendTelegramHtmlMessage(
  botToken: string,
  chatId: string,
  htmlText: string
): Promise<{ success: boolean; error?: string }> {
  if (!botToken || !chatId) {
    return {
      success: false,
      error: "Bot Token ou Chat ID Telegram manquant.",
    };
  }

  try {
    const res = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlText,
          parse_mode: "HTML",
        }),
      }
    );

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        success: false,
        error: data?.description || `Erreur Telegram HTTP ${res.status}`,
      };
    }

    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erreur réseau Telegram.",
    };
  }
}

export function formatTelegramOrderHtml(
  order: Order,
  lang: "fr" | "ar" = "fr"
): string {
  const isAr = lang === "ar";
  const dateStr = new Date(order.createdAt || Date.now()).toLocaleString(
    isAr ? "ar-DZ" : "fr-DZ"
  );

  const deliveryLabel =
    order.deliveryMode === "domicile"
      ? isAr
        ? "توصيل إلى باب المنزل (NOEST Express)"
        : "Livraison à domicile (NOEST Express)"
      : isAr
      ? "استلام من مكتب التوصيل Stop Desk (NOEST Express)"
      : "Récupération Stop Desk (NOEST Express)";

  let msg = `🛒 <b>NOUVELLE COMMANDE - Frères Zeboudj</b>\n`;
  msg += `━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `📋 <b>Commande :</b> #${escapeHtml(order.orderNumber)}\n`;
  msg += `📅 <b>Date :</b> ${escapeHtml(dateStr)}\n\n`;

  msg += `👤 <b>CLIENT :</b>\n`;
  msg += `• <b>Nom :</b> ${escapeHtml(order.customer.fullName)}\n`;
  msg += `• <b>Téléphone :</b> <code>${escapeHtml(order.customer.phone)}</code>\n`;
  msg += `• <b>Wilaya :</b> ${escapeHtml(order.customer.wilayaName)}\n`;
  msg += `• <b>Commune :</b> ${escapeHtml(order.customer.commune)}\n`;
  if (order.deliveryMode === "domicile") {
    msg += `• <b>Adresse :</b> ${escapeHtml(order.customer.address)}\n`;
  }
  if (order.customer.note) {
    msg += `• <b>Note :</b> ${escapeHtml(order.customer.note)}\n`;
  }

  msg += `\n🚚 <b>Livraison :</b> ${escapeHtml(deliveryLabel)}\n`;
  if (order.deliveryMode === "bureau" && order.customer.stopDeskAgency) {
    msg += `🏢 <b>Agence Stop Desk :</b> ${escapeHtml(order.customer.stopDeskAgency.name)}\n`;
    msg += `   ${escapeHtml(order.customer.stopDeskAgency.address)}\n`;
  }

  msg += `\n🛍️ <b>ARTICLES :</b>\n`;
  order.items.forEach((item, idx) => {
    const variants = [item.selectedSize, item.selectedColor].filter(Boolean).join(" / ");
    msg += `${idx + 1}. <b>${escapeHtml(item.name)}</b>${
      variants ? ` [${escapeHtml(variants)}]` : ""
    }\n`;
    msg += `   ${item.quantity} × ${item.price.toLocaleString("fr-FR")} DA = ${item.itemTotal.toLocaleString("fr-FR")} DA\n`;
  });

  msg += `\n━━━━━━━━━━━━━━━━━━━━\n`;
  msg += `💵 <b>Sous-total :</b> ${order.subtotal.toLocaleString("fr-FR")} DA\n`;
  msg += `🚚 <b>Livraison (NOEST) :</b> ${order.shippingFee.toLocaleString("fr-FR")} DA\n`;
  msg += `💰 <b>TOTAL À PAYER :</b> <b>${order.total.toLocaleString("fr-FR")} DA</b>`;

  return msg;
}

export async function sendServerTelegramOrder(
  order: Order,
  lang: "fr" | "ar" = "fr"
): Promise<{ sent: boolean; error?: string }> {
  try {
    const { botToken, chatId } = await getTelegramConfig();
    if (!botToken || !chatId) {
      return { sent: false, error: "Telegram non configuré." };
    }

    const html = formatTelegramOrderHtml(order, lang);
    const res = await sendTelegramHtmlMessage(botToken, chatId, html);
    return { sent: res.success, error: res.error };
  } catch (err) {
    console.error("Server Telegram notification error:", err);
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Erreur Telegram.",
    };
  }
}
