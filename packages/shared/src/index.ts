/** Project-wide constants. */
export const PROJECT_NAME = "Abigail's Cheesecakes";

export {
  DEFAULT_UNIT_SYSTEM,
  formatLength,
  formatPrice,
  formatWeight,
  lengthUnitToMm,
  mmToLengthUnit,
  parsePriceToPence,
  penceToPriceText,
  type LengthUnit,
  type UnitSystem,
} from "./units";

export { slugify } from "./slug";

export { toInternationalDigits } from "./phone";

export {
  EMPTY_BASKET,
  MAX_ITEM_QUANTITY,
  addItem,
  basketItemCount,
  basketSubtotalPence,
  parseBasket,
  removeItem,
  setQuantity,
  type Basket,
  type BasketItem,
} from "./basket";

export { applyPickupDiscount } from "./pricing";

export {
  customerStatusMessage,
  formatOrderMessage,
  type CustomerMessageStatus,
  whatsappLink,
  type OrderMessageInput,
  type OrderMessageLine,
} from "./order-message";
