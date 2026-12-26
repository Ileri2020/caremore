type ProductImageFields = {
  thumbnailUrls?: unknown;
  images?: unknown;
} | null | undefined;

function imageUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((url): url is string => typeof url === "string")
    .map((url) => url.trim())
    .filter(Boolean);
}

export function getProductImageUrls(product: ProductImageFields): string[] {
  if (!product) return [];
  return [...new Set([
    ...imageUrls(product.thumbnailUrls),
    ...imageUrls(product.images),
  ])];
}

export function getProductImageSource(product: ProductImageFields, fallback = ""): string {
  return getProductImageUrls(product)[0] || fallback;
}

export function getProductImageFallback(product: ProductImageFields, fallback = ""): string {
  return getProductImageUrls(product)[1] || fallback;
}
