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
  getBrandPromoCodes,
  getBrandUsers,
  getCatalogGroups,
  getGuestOrder,
  getMyAddresses,
  getMyOrders,
  getOptionGroups,
  getOrder,
  getProduct,
  getProductById,
  getProducts,
  getSessionProfile,
} from "@repo/platform/data";
