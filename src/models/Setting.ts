import mongoose, { Schema, Model } from "mongoose";

export interface ISettingDocument extends mongoose.Document {
  key: string;
  noestApiToken?: string;
  noestGuid?: string;
  noestAutoSend?: boolean;
  updatedAt: Date;
}

const SettingSchema = new Schema<ISettingDocument>(
  {
    key: { type: String, required: true, unique: true, default: "store_settings" },
    noestApiToken: { type: String, default: "" },
    noestGuid: { type: String, default: "RQH0BHZ6" },
    noestAutoSend: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

export const SettingModel: Model<ISettingDocument> =
  mongoose.models.Setting || mongoose.model<ISettingDocument>("Setting", SettingSchema);
