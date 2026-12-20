import mongoose, { Schema, Model } from "mongoose";

export interface ISettingDocument extends mongoose.Document {
  key: string;
  noestApiToken?: string;
  noestGuid?: string;
  noestAutoSend?: boolean;
  metaPixelId?: string;
  whatsappNotifyPhone?: string;
  callmebotApiKey?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  orderMode?: "panier" | "direct";
  updatedAt: Date;
}

const SettingSchema = new Schema<ISettingDocument>(
  {
    key: { type: String, required: true, unique: true, default: "store_settings" },
    noestApiToken: { type: String, default: "" },
    noestGuid: { type: String, default: "RQH0BHZ6" },
    noestAutoSend: { type: Boolean, default: false },
    metaPixelId: { type: String, default: "" },
    whatsappNotifyPhone: { type: String, default: "213555460770" },
    callmebotApiKey: { type: String, default: "" },
    telegramBotToken: { type: String, default: "" },
    telegramChatId: { type: String, default: "" },
    orderMode: { type: String, enum: ["panier", "direct"], default: "panier" },
  },
  {
    timestamps: true,
  }
);

export const SettingModel: Model<ISettingDocument> =
  mongoose.models.Setting || mongoose.model<ISettingDocument>("Setting", SettingSchema);
