import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import { OrderModel } from "@/models/Order";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { sendServerTelegramOrder } from "@/lib/telegram-notify";
import { getNoestCredentials, sendOrderToNoest } from "@/lib/noest";
import { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filter: any = {};
    if (status && status !== "toutes") {
      filter.status = status;
    }

    const orders = await OrderModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const formatted = orders.map((o) => ({
      ...o,
      _id: o._id.toString(),
      noest: o.noest
        ? {
            ...o.noest,
            lastSyncAt: o.noest.lastSyncAt ? new Date(o.noest.lastSyncAt).toISOString() : undefined,
          }
        : undefined,
      createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : undefined,
      updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : undefined,
    }));

    return NextResponse.json({ success: true, orders: formatted });
  } catch (error) {
    console.error("Error fetching orders:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de la récupération des commandes." },
      { status: 500 }
    );
  }
}

function generateOrderNumber(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const random = Math.floor(1000 + Math.random() * 9000);
  return `FS-${year}${month}${day}-${random}`;
}

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    const body = await request.json();

    const { customer, deliveryMode, items, subtotal, shippingFee, total, lang } = body;

    // Validation
    if (!customer || !customer.fullName || !customer.phone || !customer.wilayaName || !customer.commune || !customer.address) {
      return NextResponse.json(
        { success: false, error: "Toutes les informations client obligatoires doivent être renseignées." },
        { status: 400 }
      );
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, error: "Le panier est vide." },
        { status: 400 }
      );
    }

    const orderNumber = generateOrderNumber();

    const newOrder = await OrderModel.create({
      orderNumber,
      customer: {
        fullName: customer.fullName.trim(),
        phone: customer.phone.trim(),
        wilayaCode: customer.wilayaCode,
        wilayaName: customer.wilayaName,
        commune: customer.commune.trim(),
        address: customer.address.trim(),
        stopDeskAgency: customer.stopDeskAgency
          ? {
              code: customer.stopDeskAgency.code,
              name: customer.stopDeskAgency.name,
              address: customer.stopDeskAgency.address,
              phone: customer.stopDeskAgency.phone,
            }
          : undefined,
        note: customer.note ? customer.note.trim() : "",
      },
      deliveryMode: deliveryMode === "bureau" ? "bureau" : "domicile",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      items: items.map((item: any) => ({
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        selectedSize: item.selectedSize || undefined,
        selectedColor: item.selectedColor || undefined,
        image: item.image,
        itemTotal: item.price * item.quantity,
      })),
      subtotal,
      shippingFee,
      total,
      status: "en attente",
    });

    const plainOrder: Order = {
      _id: newOrder._id.toString(),
      orderNumber: newOrder.orderNumber,
      customer: newOrder.customer,
      deliveryMode: newOrder.deliveryMode,
      items: newOrder.items,
      subtotal: newOrder.subtotal,
      shippingFee: newOrder.shippingFee,
      total: newOrder.total,
      status: newOrder.status,
      createdAt: newOrder.createdAt.toISOString(),
      updatedAt: newOrder.updatedAt.toISOString(),
    };

    // Optional automatic push to NOEST Express if configured & enabled
    try {
      const noestCreds = await getNoestCredentials();
      if (noestCreds.autoSend && noestCreds.apiToken && noestCreds.guid) {
        const noestRes = await sendOrderToNoest(plainOrder, noestCreds);
        if (noestRes.success && noestRes.tracking) {
          newOrder.noest = {
            tracking: noestRes.tracking,
            validated: noestRes.validated,
            status: noestRes.status,
            lastSyncAt: new Date(),
          };
          newOrder.status = "expédiée";
          await newOrder.save();
          plainOrder.noest = {
            tracking: noestRes.tracking,
            validated: noestRes.validated,
            status: noestRes.status,
            lastSyncAt: new Date().toISOString(),
          };
          plainOrder.status = "expédiée";
        } else if (noestRes.error) {
          newOrder.noest = { error: noestRes.error, lastSyncAt: new Date() };
          await newOrder.save();
        }
      }
    } catch (noestErr) {
      console.error("Non-blocking NOEST auto-send error:", noestErr);
    }

    // Send order directly to Telegram
    let telegramSent = false;
    try {
      const tgRes = await sendServerTelegramOrder(
        plainOrder,
        lang === "ar" ? "ar" : "fr"
      );
      telegramSent = tgRes.sent;
      if (!tgRes.sent && tgRes.error) {
        console.warn("Telegram notification skipped/failed:", tgRes.error);
      }
    } catch (notifyErr) {
      console.error("Non-blocking Telegram notification error:", notifyErr);
    }

    const whatsappUrl = buildWhatsAppUrl(plainOrder, lang === "ar" ? "ar" : "fr");

    return NextResponse.json({
      success: true,
      order: plainOrder,
      telegramSent,
      whatsappUrl,
    });
  } catch (error) {
    console.error("Error creating order:", error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de l'enregistrement de la commande." },
      { status: 500 }
    );
  }
}
