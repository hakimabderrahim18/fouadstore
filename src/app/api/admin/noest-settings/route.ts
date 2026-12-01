import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { SettingModel } from "@/models/Setting";

export const dynamic = "force-dynamic";

function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 10) return `${token.slice(0, 4)}****`;
  return `${token.slice(0, 8)}...${token.slice(-4)}`;
}

export async function GET() {
  try {
    await connectToDatabase();
    const settings = await SettingModel.findOneAndUpdate(
      { key: "store_settings" },
      {
        $setOnInsert: {
          key: "store_settings",
          noestApiToken: process.env.NOEST_API_TOKEN || "",
          noestGuid: process.env.NOEST_GUID || "RQH0BHZ6",
          noestAutoSend: false,
        },
      },
      { new: true, upsert: true }
    ).lean();

    const effectiveToken =
      (settings.noestApiToken && settings.noestApiToken.trim()) ||
      process.env.NOEST_API_TOKEN?.trim() ||
      "";
    const effectiveGuid =
      (settings.noestGuid && settings.noestGuid.trim()) ||
      process.env.NOEST_GUID?.trim() ||
      "RQH0BHZ6";

    return NextResponse.json({
      success: true,
      settings: {
        hasToken: Boolean(effectiveToken),
        maskedToken: maskToken(effectiveToken),
        guid: effectiveGuid,
        autoSend: Boolean(settings.noestAutoSend),
      },
    });
  } catch (error) {
    console.error("Error fetching NOEST settings:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de la récupération des paramètres NOEST." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();

    const update: Record<string, unknown> = {};

    if (typeof body.apiToken === "string" && body.apiToken.trim().length > 0) {
      update.noestApiToken = body.apiToken.trim();
    }
    if (typeof body.guid === "string" && body.guid.trim().length > 0) {
      update.noestGuid = body.guid.trim();
    }
    if (typeof body.autoSend === "boolean") {
      update.noestAutoSend = body.autoSend;
    }

    const updated = await SettingModel.findOneAndUpdate(
      { key: "store_settings" },
      { $set: update },
      { new: true, upsert: true }
    ).lean();

    const effectiveToken =
      (updated?.noestApiToken && updated.noestApiToken.trim()) ||
      process.env.NOEST_API_TOKEN?.trim() ||
      "";

    return NextResponse.json({
      success: true,
      settings: {
        hasToken: Boolean(effectiveToken),
        maskedToken: maskToken(effectiveToken),
        guid: updated?.noestGuid || "RQH0BHZ6",
        autoSend: Boolean(updated?.noestAutoSend),
      },
      message: "Configuration NOEST Express enregistrée avec succès.",
    });
  } catch (error) {
    console.error("Error updating NOEST settings:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'enregistrement des paramètres NOEST." },
      { status: 500 }
    );
  }
}
