import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { ProductModel } from "@/models/Product";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string; index: string } }
) {
  try {
    await connectToDatabase();
    const { id, index } = params;
    const idx = Math.max(0, parseInt(index, 10) || 0);

    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { slug: id };

    const product = await ProductModel.findOne(query, { images: 1 }).lean();
    const rawImg = product?.images?.[idx];

    if (!rawImg) {
      return new NextResponse("Not Found", { status: 404 });
    }

    if (rawImg.startsWith("http://") || rawImg.startsWith("https://") || rawImg.startsWith("/")) {
      return NextResponse.redirect(rawImg);
    }

    const match = rawImg.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return new NextResponse("Invalid image format", { status: 400 });
    }

    const mimeType = match[1];
    const buffer = Buffer.from(match[2], "base64");

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Length": String(buffer.length),
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    console.error("Error serving product image:", err);
    return new NextResponse("Internal Error", { status: 500 });
  }
}
