import { catalogImages, demoBrand, demoProducts } from "@/lib/catalog";
import { setPreviewCatalog } from "@repo/platform/preview";

setPreviewCatalog({
  brand: demoBrand,
  products: demoProducts,
  images: catalogImages,
});

export {
  getBrand,
  getBrandOrders,
  getBrandUsers,
  getCatalogGroups,
  getMyOrders,
  getOptionGroups,
  getOrder,
  getProduct,
  getProductById,
  getProducts,
  getSessionProfile,
} from "@repo/platform/data";
