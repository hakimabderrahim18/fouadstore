import React from "react";
import { connectToDatabase } from "@/lib/mongodb";
import { OrderModel } from "@/models/Order";
import { getNoestCredentials } from "@/lib/noest";
import OrdersManagementClient from "@/components/admin/OrdersManagementClient";
import { Order } from "@/lib/types";

export const dynamic = "force-dynamic";

function maskToken(token: string): string {
  if (!token) return "";
  if (token.length <= 10) return `${token.slice(0, 4)}****`;
  return `${token.slice(0, 8)}...${token.slice(-4)}`;
}

export default async function AdminOrdersPage() {
  await connectToDatabase();

  const [ordersDocs, creds] = await Promise.all([
    OrderModel.find().sort({ createdAt: -1 }).limit(150).lean(),
    getNoestCredentials(),
  ]);

  const initialOrders: Order[] = ordersDocs.map((o) => ({
    _id: o._id.toString(),
    orderNumber: o.orderNumber,
    customer: o.customer,
    deliveryMode: o.deliveryMode,
    items: o.items,
    subtotal: o.subtotal,
    shippingFee: o.shippingFee,
    total: o.total,
    status: o.status,
    noest: o.noest
      ? {
          tracking: o.noest.tracking,
          status: o.noest.status,
          validated: o.noest.validated,
          error: o.noest.error,
          lastSyncAt: o.noest.lastSyncAt
            ? new Date(o.noest.lastSyncAt).toISOString()
            : undefined,
        }
      : undefined,
    createdAt: o.createdAt ? new Date(o.createdAt).toISOString() : undefined,
    updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : undefined,
  }));

  return (
    <OrdersManagementClient
      initialOrders={initialOrders}
      initialNoestSettings={{
        hasToken: Boolean(creds.apiToken),
        maskedToken: maskToken(creds.apiToken),
        guid: creds.guid,
        autoSend: creds.autoSend,
      }}
    />
  );
}
