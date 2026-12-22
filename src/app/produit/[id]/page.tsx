import { notFound } from "next/navigation";
import { Metadata } from "next";
import { connectToDatabase } from "@/lib/mongodb";
import { ProductModel } from "@/models/Product";
import ProductDetailClient from "@/components/ProductDetailClient";
import mongoose from "mongoose";
import { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

interface Props {
  params: { id: string };
}

async function getProduct(id: string): Promise<Product | null> {
  try {
    await connectToDatabase();
    let productDoc = null;

    if (mongoose.Types.ObjectId.isValid(id)) {
      productDoc = await ProductModel.findById(id).lean();
    }

    if (!productDoc) {
      productDoc = await ProductModel.findOne({ slug: id }).lean();
    }

    if (!productDoc) return null;

    const idStr = productDoc._id.toString();
    const v = productDoc.updatedAt ? new Date(productDoc.updatedAt).getTime() : 1;
    const optimizedImages = (productDoc.images || []).map((img: string, idx: number) =>
      img.startsWith("data:") ? `/api/products/${idStr}/image/${idx}?v=${v}` : img
    );

    return {
      _id: idStr,
      name: productDoc.name,
      nameAr: productDoc.nameAr,
      slug: productDoc.slug,
      description: productDoc.description,
      descriptionAr: productDoc.descriptionAr,
      price: productDoc.price,
      promoPrice: productDoc.promoPrice,
      images: optimizedImages,
      stock: productDoc.stock,
      category: productDoc.category,
      variants: productDoc.variants,
      createdAt: productDoc.createdAt?.toISOString(),
      updatedAt: productDoc.updatedAt?.toISOString(),
    };
  } catch (err) {
    console.error("Error retrieving product:", err);
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct(params.id);
  if (!product) {
    return {
      title: "Produit non trouvé | Frères Zeboudj",
    };
  }
  const hasPromo = Boolean(product.promoPrice && product.promoPrice < product.price);
  const effectivePrice = hasPromo ? product.promoPrice! : product.price;
  const cleanDesc = product.description.slice(0, 160);

  return {
    title: `${product.name} - ${effectivePrice} DA | Frères Zeboudj`,
    description: cleanDesc,
    openGraph: {
      type: "website",
      title: `${product.name} - ${effectivePrice} DA | Frères Zeboudj`,
      description: cleanDesc,
      images: product.images?.[0] ? [{ url: product.images[0] }] : [],
    },
    other: {
      "product:price:amount": String(effectivePrice),
      "product:price:currency": "DZD",
    },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct(params.id);

  if (!product) {
    notFound();
  }

  return <ProductDetailClient product={product} />;
}
