import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { SettingModel } from "@/models/Setting";
import { ADMIN_COOKIE_NAME, isValidAdminToken } from "@/lib/auth";
import { sendCallMeBotMessage } from "@/lib/whatsapp-notify";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    if (!isValidAdminToken(sessionCookie)) {
      return NextResponse.json({ success: false, error: "Non autorisé." }, { status: 401 });
    }

    await connectToDatabase();
    const body = await request.json();

    const phone =
      typeof body.whatsappNotifyPhone === "string" && body.whatsappNotifyPhone.trim()
        ? body.whatsappNotifyPhone.trim().replace(/[^0-9]/g, "")
        : "213555460770";

    const update: Record<string, unknown> = { whatsappNotifyPhone: phone };
    if (typeof body.callmebotApiKey === "string") {
      update.callmebotApiKey = body.callmebotApiKey.trim();
    }

    const updated = await SettingModel.findOneAndUpdate(
      { key: "store_settings" },
      { $set: update },
      { new: true, upsert: true }
    ).lean();

    return NextResponse.json({
      success: true,
      whatsappNotifyPhone: updated?.whatsappNotifyPhone || "213555460770",
      hasApiKey: Boolean(updated?.callmebotApiKey),
      message: "Paramètres WhatsApp enregistrés !",
    });
  } catch (error) {
    console.error("Error updating WhatsApp settings:", error);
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

    await connectToDatabase();
    const settings = await SettingModel.findOne({ key: "store_settings" }).lean();
    const phone =
      settings?.whatsappNotifyPhone ||
      process.env.WHATSAPP_NOTIFY_PHONE ||
      "213555460770";
    const apiKey =
      settings?.callmebotApiKey || process.env.WHATSAPP_CALLMEBOT_APIKEY || "";

    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: "Veuillez d'abord enregistrer votre clé API CallMeBot." },
        { status: 400 }
      );
    }

    const res = await sendCallMeBotMessage(
      phone,
      apiKey,
      "✅ Test Frères Zeboudj : les notifications automatiques de commandes WhatsApp sont bien activées !"
    );

    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      message: `Message test envoyé sur WhatsApp (+${phone}) !`,
    });
  } catch (error) {
    console.error("Error testing WhatsApp:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors du test WhatsApp." },
      { status: 500 }
    );
  }
}
