import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { SettingModel } from "@/models/Setting";
import { ADMIN_COOKIE_NAME, isValidAdminToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();
    const settings = await SettingModel.findOne({ key: "store_settings" }).lean();
    const metaPixelId =
      (settings?.metaPixelId && settings.metaPixelId.trim()) ||
      process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() ||
      "";
    const orderMode = settings?.orderMode === "direct" ? "direct" : "panier";

    return NextResponse.json({
      success: true,
      metaPixelId,
      orderMode,
    });
  } catch (error) {
    console.error("Error fetching public settings:", error);
    return NextResponse.json({
      success: true,
      metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "",
      orderMode: "panier",
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const sessionCookie = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    if (!isValidAdminToken(sessionCookie)) {
      return NextResponse.json({ success: false, error: "Non autorisé." }, { status: 401 });
    }

    await connectToDatabase();
    const body = await request.json();
    const update: Record<string, unknown> = {};

    if (typeof body.metaPixelId === "string") {
      update.metaPixelId = body.metaPixelId.trim();
    }
    if (body.orderMode === "panier" || body.orderMode === "direct") {
      update.orderMode = body.orderMode;
    }

    const updated = await SettingModel.findOneAndUpdate(
      { key: "store_settings" },
      { $set: update },
      { new: true, upsert: true }
    ).lean();

    return NextResponse.json({
      success: true,
      metaPixelId: updated?.metaPixelId || "",
      orderMode: updated?.orderMode === "direct" ? "direct" : "panier",
      message:
        body.orderMode !== undefined
          ? `Mode de commande activé : ${
              updated?.orderMode === "direct" ? "Formulaire Direct" : "Panier"
            }`
          : updated?.metaPixelId
          ? "Meta Pixel ID enregistré avec succès !"
          : "Paramètres enregistrés.",
    });
  } catch (error) {
    console.error("Error updating store settings:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'enregistrement des paramètres." },
      { status: 500 }
    );
  }
}
