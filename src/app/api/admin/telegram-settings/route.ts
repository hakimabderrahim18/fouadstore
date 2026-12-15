import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { SettingModel } from "@/models/Setting";
import { ADMIN_COOKIE_NAME, isValidAdminToken } from "@/lib/auth";
import { sendTelegramHtmlMessage } from "@/lib/telegram-notify";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    if (!isValidAdminToken(sessionCookie)) {
      return NextResponse.json({ success: false, error: "Non autorisé." }, { status: 401 });
    }

    await connectToDatabase();
    const body = await request.json();

    const update: Record<string, unknown> = {};
    if (typeof body.telegramBotToken === "string" && body.telegramBotToken.trim()) {
      update.telegramBotToken = body.telegramBotToken.trim();
    }
    if (typeof body.telegramChatId === "string") {
      update.telegramChatId = body.telegramChatId.trim();
    }

    const updated = await SettingModel.findOneAndUpdate(
      { key: "store_settings" },
      { $set: update },
      { new: true, upsert: true }
    ).lean();

    return NextResponse.json({
      success: true,
      hasToken: Boolean(updated?.telegramBotToken),
      chatId: updated?.telegramChatId || "",
      message: "Paramètres Telegram enregistrés !",
    });
  } catch (error) {
    console.error("Error updating Telegram settings:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'enregistrement." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    if (!isValidAdminToken(sessionCookie)) {
      return NextResponse.json({ success: false, error: "Non autorisé." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));

    await connectToDatabase();
    const settings = await SettingModel.findOne({ key: "store_settings" }).lean();
    const botToken =
      (typeof body.botToken === "string" && body.botToken.trim()) ||
      settings?.telegramBotToken ||
      process.env.TELEGRAM_BOT_TOKEN ||
      "";
    const chatId =
      (typeof body.chatId === "string" && body.chatId.trim()) ||
      settings?.telegramChatId ||
      process.env.TELEGRAM_CHAT_ID ||
      "";

    // Auto-detect Chat ID from getUpdates if requested
    if (body.action === "detect") {
      if (!botToken) {
        return NextResponse.json(
          { success: false, error: "Veuillez d'abord coller votre Bot Token." },
          { status: 400 }
        );
      }

      const updRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates`
      );
      const updData = await updRes.json().catch(() => ({}));

      if (!updRes.ok || !updData?.ok) {
        return NextResponse.json(
          { success: false, error: updData?.description || "Bot Token invalide." },
          { status: 400 }
        );
      }

      const results = Array.isArray(updData.result) ? updData.result : [];
      // Find latest message/chat id
      let detectedChatId = "";
      for (let i = results.length - 1; i >= 0; i--) {
        const cId =
          results[i]?.message?.chat?.id ||
          results[i]?.my_chat_member?.chat?.id ||
          results[i]?.channel_post?.chat?.id;
        if (cId) {
          detectedChatId = String(cId);
          break;
        }
      }

      if (!detectedChatId) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Aucun message trouvé. Ouvrez votre bot sur Telegram et cliquez sur Démarrer (/start), puis réessayez.",
          },
          { status: 400 }
        );
      }

      // Save both token and detected chatId automatically
      await SettingModel.findOneAndUpdate(
        { key: "store_settings" },
        { $set: { telegramBotToken: botToken, telegramChatId: detectedChatId } },
        { upsert: true }
      );

      return NextResponse.json({
        success: true,
        chatId: detectedChatId,
        hasToken: true,
        message: `Chat ID détecté et enregistré (${detectedChatId}) !`,
      });
    }

    // Otherwise: send test message
    if (!botToken || !chatId) {
      return NextResponse.json(
        {
          success: false,
          error: "Veuillez configurer le Bot Token et le Chat ID avant de tester.",
        },
        { status: 400 }
      );
    }

    const res = await sendTelegramHtmlMessage(
      botToken,
      chatId,
      "✅ <b>Test Frères Zeboudj</b> : Votre bot Telegram est bien connecté ! Vous recevrez ici chaque nouvelle commande automatiquement."
    );

    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: "Message test envoyé sur votre Telegram !",
    });
  } catch (error) {
    console.error("Error in Telegram settings POST:", error);
    return NextResponse.json(
      { success: false, error: "Erreur serveur Telegram." },
      { status: 500 }
    );
  }
}
