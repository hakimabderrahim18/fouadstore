import { Order } from "./types";
import { connectToDatabase } from "./mongodb";
import { SettingModel } from "@/models/Setting";

const NOEST_API_BASE = "https://app.noest-dz.com/api/public";

export interface NoestCredentials {
  apiToken: string;
  guid: string;
  autoSend: boolean;
}

export async function getNoestCredentials(): Promise<NoestCredentials> {
  await connectToDatabase();
  const settings = await SettingModel.findOne({ key: "store_settings" }).lean();

  const apiToken =
    (settings?.noestApiToken && settings.noestApiToken.trim()) ||
    process.env.NOEST_API_TOKEN?.trim() ||
    "";

  const guid =
    (settings?.noestGuid && settings.noestGuid.trim()) ||
    process.env.NOEST_GUID?.trim() ||
    "RQH0BHZ6";

  const autoSend = Boolean(settings?.noestAutoSend);

  return { apiToken, guid, autoSend };
}

export interface NoestCreateResult {
  success: boolean;
  tracking?: string;
  validated?: boolean;
  status?: string;
  error?: string;
  raw?: unknown;
}

/**
 * Formats an order into the NOEST Express v2.4 payload, creates the parcel,
 * and immediately calls /valid/order so it does not stay in draft state.
 */
export async function sendOrderToNoest(
  order: Order,
  credentials?: NoestCredentials
): Promise<NoestCreateResult> {
  const creds = credentials || (await getNoestCredentials());

  if (!creds.apiToken || !creds.guid) {
    return {
      success: false,
      error:
        "Identifiants NOEST Express manquants (API Token ou GUID). Veuillez les configurer dans Administration > Commandes & NOEST.",
    };
  }

  const cleanPhone = (order.customer.phone || "").replace(/[\s.-]/g, "");
  const wilayaId = parseInt(order.customer.wilayaCode, 10) || 16;
  const isStopDesk = order.deliveryMode === "bureau" ? 1 : 0;

  const productSummary = order.items
    .map((item) => {
      const variants = [item.selectedSize, item.selectedColor].filter(Boolean).join("/");
      return `${item.name}${variants ? ` (${variants})` : ""} x${item.quantity}`;
    })
    .join(", ")
    .slice(0, 250);

  // NOEST station codes strip leading zeroes for single-digit wilayas (e.g., 01A -> 1A)
  const rawStationCode = order.customer.stopDeskAgency?.code;
  const stationCode = rawStationCode ? rawStationCode.replace(/^0+/, "") : undefined;

  const payload: Record<string, unknown> = {
    api_token: creds.apiToken,
    user_guid: creds.guid,
    reference: order.orderNumber,
    client: order.customer.fullName,
    nom: order.customer.fullName,
    phone: cleanPhone,
    telephone: cleanPhone,
    adresse: order.customer.address,
    wilaya_id: wilayaId,
    wilaya: wilayaId,
    commune: order.customer.commune,
    montant: Math.round(order.total),
    produit: productSummary || "Commande FouadStore",
    product: productSummary || "Commande FouadStore",
    type_id: 1,
    type: 1,
    poids: 1,
    stop_desk: isStopDesk,
    remarque: order.customer.note || "",
  };

  if (isStopDesk === 1 && stationCode) {
    payload.station_code = stationCode;
  }

  try {
    const createRes = await fetch(`${NOEST_API_BASE}/create/order`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const createData = await createRes.json().catch(() => ({}));

    if (!createRes.ok || createData?.success === false) {
      const errMsg =
        createData?.message ||
        createData?.error ||
        (createData?.errors ? JSON.stringify(createData.errors) : null) ||
        `Erreur HTTP ${createRes.status} lors de la création sur NOEST.`;
      return {
        success: false,
        error: errMsg,
        raw: createData,
      };
    }

    const tracking: string | undefined =
      createData?.tracking ||
      createData?.data?.tracking ||
      createData?.order?.tracking;

    if (!tracking) {
      return {
        success: false,
        error: "Réponse NOEST inattendue : aucun numéro de suivi (tracking) reçu.",
        raw: createData,
      };
    }

    // Immediately validate the order on NOEST so it moves out of Draft state
    let validated = false;
    try {
      const validRes = await fetch(`${NOEST_API_BASE}/valid/order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          api_token: creds.apiToken,
          user_guid: creds.guid,
          tracking,
        }),
      });
      const validData = await validRes.json().catch(() => ({}));
      validated = validRes.ok && validData?.success !== false;
    } catch (validErr) {
      console.error("NOEST validation step error:", validErr);
    }

    return {
      success: true,
      tracking,
      validated,
      status: validated ? "Validée sur NOEST" : "Créée (brouillon NOEST)",
      raw: createData,
    };
  } catch (err) {
    console.error("NOEST API connection error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? `Erreur réseau NOEST : ${err.message}`
          : "Impossible de contacter le serveur NOEST Express.",
    };
  }
}

export async function fetchNoestTrackingStatus(
  tracking: string,
  credentials?: NoestCredentials
): Promise<{ success: boolean; status?: string; error?: string; raw?: unknown }> {
  const creds = credentials || (await getNoestCredentials());

  if (!creds.apiToken || !creds.guid) {
    return { success: false, error: "Identifiants NOEST Express non configurés." };
  }

  try {
    const res = await fetch(`${NOEST_API_BASE}/get/trackings/info`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        api_token: creds.apiToken,
        user_guid: creds.guid,
        trackings: [tracking],
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        success: false,
        error: data?.message || `Erreur HTTP ${res.status}`,
        raw: data,
      };
    }

    const info = data?.[tracking] || data?.data?.[tracking] || data?.data?.[0];
    const currentStatus =
      info?.OrderInfo?.current_status ||
      info?.current_status ||
      info?.status ||
      data?.status ||
      "En cours";

    return {
      success: true,
      status: String(currentStatus),
      raw: data,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Erreur lors de la vérification du suivi.",
    };
  }
}
