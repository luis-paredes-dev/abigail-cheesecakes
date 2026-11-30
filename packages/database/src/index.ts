export { createDatabaseClient, type DatabaseClient } from "./client";
export type { Database, Json } from "./types.generated";

export { getActiveProducts, getProductBySlug, type ProductWithSizes } from "./queries/products";
export { createOrder, type CreateOrderInput, type OrderItemInput } from "./queries/orders";
export { getActiveDeliveryZones, type DeliveryZone } from "./queries/delivery-zones";
export { getShopSettings, type ShopSettings } from "./queries/shop-settings";
export { ALLERGEN_LABELS, ALLERGENS, type Allergen } from "./allergens";
export {
  deleteProduct,
  findFreeSlug,
  getAllProducts,
  getProductForEdit,
  reorderProducts,
  saveProduct,
  setProductActive,
  type AdminProductListItem,
  type ProductForEdit,
  type SaveProductInput,
} from "./queries/admin-products";
