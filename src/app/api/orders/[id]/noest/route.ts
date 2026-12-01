import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { OrderModel } from "@/models/Order";
import { sendOrderToNoest, fetchNoestTrackingStatus } from "@/lib/noest";
import { Order } from "@/lib/types";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

async function findOrderByIdOrNumber(id: string) {
  if (mongoose.Types.ObjectId.isValid(id)) {
    const byId = await OrderModel.findById(id);
    if (byId) return byId;
  }
  return await OrderModel.findOne({ orderNumber: id });
}

export async function POST(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const orderDoc = await findOrderByIdOrNumber(params.id);

    if (!orderDoc) {
      return NextResponse.json(
        { success: false, error: "Commande introuvable." },
        { status: 404 }
      );
    }

    if (orderDoc.noest?.tracking) {
      return NextResponse.json({
        success: true,
        tracking: orderDoc.noest.tracking,
        noest: orderDoc.noest,
        message: "Cette commande possède déjà un suivi NOEST.",
      });
    }

    const plainOrder: Order = {
      _id: orderDoc._id.toString(),
      orderNumber: orderDoc.orderNumber,
      customer: orderDoc.customer,
      deliveryMode: orderDoc.deliveryMode,
      items: orderDoc.items,
      subtotal: orderDoc.subtotal,
      shippingFee: orderDoc.shippingFee,
      total: orderDoc.total,
      status: orderDoc.status,
    };

    const result = await sendOrderToNoest(plainOrder);

    if (!result.success) {
      orderDoc.noest = {
        ...orderDoc.noest,
        error: result.error,
        lastSyncAt: new Date(),
      };
      await orderDoc.save();

      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    orderDoc.noest = {
      tracking: result.tracking,
      validated: result.validated,
      status: result.status,
      lastSyncAt: new Date(),
      error: undefined,
    };

    if (orderDoc.status === "en attente" || orderDoc.status === "confirmée") {
      orderDoc.status = "expédiée";
    }

    await orderDoc.save();

    return NextResponse.json({
      success: true,
      tracking: result.tracking,
      validated: result.validated,
      status: orderDoc.status,
      noest: {
        tracking: orderDoc.noest.tracking,
        validated: orderDoc.noest.validated,
        status: orderDoc.noest.status,
        lastSyncAt: orderDoc.noest.lastSyncAt?.toISOString(),
      },
      message: `Colis créé sur NOEST Express (${result.tracking}).`,
    });
  } catch (error) {
    console.error("Error pushing order to NOEST:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'envoi vers NOEST Express." },
      { status: 500 }
    );
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await connectToDatabase();
    const orderDoc = await findOrderByIdOrNumber(params.id);

    if (!orderDoc) {
      return NextResponse.json(
        { success: false, error: "Commande introuvable." },
        { status: 404 }
      );
    }

    if (!orderDoc.noest?.tracking) {
      return NextResponse.json(
        { success: false, error: "Aucun numéro de suivi NOEST associé à cette commande." },
        { status: 400 }
      );
    }

    const trackResult = await fetchNoestTrackingStatus(orderDoc.noest.tracking);

    if (!trackResult.success) {
      return NextResponse.json(
        { success: false, error: trackResult.error },
        { status: 400 }
      );
    }

    orderDoc.noest.status = trackResult.status;
    orderDoc.noest.lastSyncAt = new Date();
    await orderDoc.save();

    return NextResponse.json({
      success: true,
      noest: {
        tracking: orderDoc.noest.tracking,
        validated: orderDoc.noest.validated,
        status: orderDoc.noest.status,
        lastSyncAt: orderDoc.noest.lastSyncAt?.toISOString(),
      },
    });
  } catch (error) {
    console.error("Error checking NOEST tracking:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de la vérification du suivi NOEST." },
      { status: 500 }
    );
  }
}
