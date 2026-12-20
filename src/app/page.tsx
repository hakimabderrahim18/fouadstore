import { connectToDatabase } from "@/lib/mongodb";
import { ProductModel } from "@/models/Product";
import { UserModel } from "@/models/User";
import { initialProducts, initialAdminAccount } from "@/lib/seed-data";
import HomeProductGrid from "@/components/HomeProductGrid";
import { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

let seedVerified = false;

async function getInitialProducts() {
  try {
    await connectToDatabase();

    if (!seedVerified) {
      const [count, userCount] = await Promise.all([
        ProductModel.countDocuments(),
        UserModel.countDocuments(),
      ]);
      if (count === 0) {
        await ProductModel.insertMany(initialProducts);
      }
      if (userCount === 0) {
        await UserModel.create(initialAdminAccount);
      }
      seedVerified = true;
    }

    const limit = 12;
    const [total, productsDoc] = await Promise.all([
      ProductModel.countDocuments(),
      ProductModel.find({}, { images: { $slice: 1 }, description: 0, descriptionAr: 0 })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
    ]);

    // Serialize MongoDB objects and replace heavy base64 strings with cacheable image URLs
    const products: Product[] = productsDoc.map((p) => {
      const id = p._id.toString();
      const v = p.updatedAt ? new Date(p.updatedAt).getTime() : 1;
      const optimizedImages = (p.images || []).map((img: string, idx: number) =>
        img.startsWith("data:") ? `/api/products/${id}/image/${idx}?v=${v}` : img
      );
      return {
        _id: id,
        name: p.name,
        nameAr: p.nameAr,
        slug: p.slug,
        description: "",
        price: p.price,
        promoPrice: p.promoPrice,
        images: optimizedImages,
        stock: p.stock,
        category: p.category,
        variants: p.variants,
        createdAt: p.createdAt?.toISOString(),
        updatedAt: p.updatedAt?.toISOString(),
      };
    });

    const totalPages = Math.ceil(total / limit);

    return {
      products,
      pagination: {
        page: 1,
        limit,
        total,
        totalPages,
        hasMore: 1 < totalPages,
      },
    };
  } catch (err) {
    console.error("Error fetching initial products in page.tsx:", err);
    return {
      products: [],
      pagination: {
        page: 1,
        limit: 12,
        total: 0,
        totalPages: 0,
        hasMore: false,
      },
    };
  }
}

export default async function HomePage() {
  const { products, pagination } = await getInitialProducts();

  return (
    <div className="w-full">
      <HomeProductGrid
        initialProducts={products}
        initialPagination={pagination}
      />
    </div>
  );
}
