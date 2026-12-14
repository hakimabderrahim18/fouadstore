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

    return NextResponse.json({
      success: true,
      metaPixelId,
    });
  } catch (error) {
    console.error("Error fetching public settings:", error);
    return NextResponse.json({
      success: true,
      metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim() || "",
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
    const metaPixelId =
      typeof body.metaPixelId === "string" ? body.metaPixelId.trim() : "";

    const updated = await SettingModel.findOneAndUpdate(
      { key: "store_settings" },
      { $set: { metaPixelId } },
      { new: true, upsert: true }
    ).lean();

    return NextResponse.json({
      success: true,
      metaPixelId: updated?.metaPixelId || "",
      message: metaPixelId
        ? "Meta Pixel ID enregistré avec succès !"
        : "Meta Pixel désactivé.",
    });
  } catch (error) {
    console.error("Error updating Meta Pixel settings:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'enregistrement du Meta Pixel." },
      { status: 500 }
    );
  }
}
