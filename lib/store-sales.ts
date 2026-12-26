import { prisma } from "@/lib/prisma";
import { getCountProducts } from "@/lib/stock-counts";

const WALK_IN_EMAIL = "walk-in@futuremedpharmacy.invalid";

export class StoreSaleAvailabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoreSaleAvailabilityError";
  }
}

function normalizedName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export async function validateStoreSaleStock(
  rows: Record<string, unknown>[],
  excludeCartId?: string,
) {
  const rowNames = rows.map((row) => String(row.productName || "").trim());
  if (rowNames.some((name) => !name)) {
    throw new StoreSaleAvailabilityError("Every sale row must select a product.");
  }
  const names = Array.from(new Set(rowNames));
  const products = await prisma.product.findMany({
    where: { OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) },
    select: { id: true, name: true },
  });
  const groupedProducts = new Map<string, typeof products>();
  for (const product of products) {
    const key = normalizedName(product.name);
    groupedProducts.set(key, [...(groupedProducts.get(key) || []), product]);
  }
  const ambiguous = names.filter((name) => (groupedProducts.get(normalizedName(name))?.length || 0) > 1);
  if (ambiguous.length) {
    throw new StoreSaleAvailabilityError(`Merge duplicate catalog products before recording sales: ${ambiguous.join(", ")}`);
  }
  const productByName = new Map(Array.from(groupedProducts, ([key, matches]) => [key, matches[0]]));
  const missing = names.filter((name) => !productByName.has(normalizedName(name)));
  if (missing.length) {
    throw new StoreSaleAvailabilityError(`Products not found in the shared catalog: ${missing.join(", ")}`);
  }

  const requestedByProduct = new Map<string, { name: string; quantity: number }>();
  for (const row of rows) {
    const name = String(row.productName).trim();
    const product = productByName.get(normalizedName(name));
    const quantity = Number(row.totalPcs ?? row.qty ?? row.pcsQty ?? 0);
    const unitPrice = Number(row.salesPrice ?? row.price ?? row.pcsSalesPrice ?? 0);
    if (!product || !Number.isInteger(quantity) || quantity <= 0) {
      throw new StoreSaleAvailabilityError(`Enter a whole-number quantity greater than zero for ${name}.`);
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      throw new StoreSaleAvailabilityError(`"${product.name}" needs a sale price before it can be sold.`);
    }
    const current = requestedByProduct.get(product.id);
    requestedByProduct.set(product.id, {
      name: product.name,
      quantity: (current?.quantity || 0) + quantity,
    });
  }

  const availability = await getCountProducts(undefined, excludeCartId);
  const availableByProductId = new Map(availability.map((item) => [item.productId, item.expectedPcs]));
  for (const [productId, request] of requestedByProduct) {
    const available = availableByProductId.get(productId);
    if (available === undefined) {
      throw new StoreSaleAvailabilityError(`"${request.name}" must be added to Stock before it can be sold.`);
    }
    if (available < request.quantity) {
      throw new StoreSaleAvailabilityError(
        `Only ${Math.max(0, available)} pieces of "${request.name}" are available.`,
      );
    }
  }
}

export async function getWalkInCustomerId() {
  const customer = await prisma.user.upsert({
    where: { email: WALK_IN_EMAIL },
    create: { email: WALK_IN_EMAIL, name: "Walk-in Customer", role: "customer" },
    update: {},
    select: { id: true },
  });
  return customer.id;
}

export async function createStoreSaleCart({
  rows,
  date,
  staffName,
  staffId,
  customerName,
  paymentMethod,
  cashPaid,
  posPayment,
  change,
  localSyncId,
  requireStockedProducts = false,
  excludeSaleId,
}: {
  rows: Record<string, unknown>[];
  date?: { date?: string; from?: string; to?: string };
  staffName?: string;
  staffId?: string;
  customerName?: string;
  paymentMethod?: string;
  cashPaid?: number;
  posPayment?: number;
  change?: number;
  localSyncId?: string;
  requireStockedProducts?: boolean;
  excludeSaleId?: string;
}) {
  const rowNames = rows.map((row) => String(row.productName || "").trim());
  if (rowNames.some((name) => !name)) throw new Error("Every sale row must select a product.");
  const names = Array.from(new Set(rowNames));

  const products = await prisma.product.findMany({
    where: { OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) },
    select: { id: true, name: true },
  });
  const groupedProducts = new Map<string, typeof products>();
  for (const product of products) {
    const key = normalizedName(product.name);
    groupedProducts.set(key, [...(groupedProducts.get(key) || []), product]);
  }
  const ambiguous = names.filter((name) => (groupedProducts.get(normalizedName(name))?.length || 0) > 1);
  if (ambiguous.length) throw new Error(`Merge duplicate catalog products before recording sales: ${ambiguous.join(", ")}`);
  const productByName = new Map(Array.from(groupedProducts, ([key, matches]) => [key, matches[0]]));
  const missing = names.filter((name) => !productByName.has(normalizedName(name)));
  if (missing.length) throw new Error(`Products not found in the shared catalog: ${missing.join(", ")}`);

  if (requireStockedProducts) {
    await validateStoreSaleStock(rows, excludeSaleId);
  }

  const cartItems = rows.map((row) => {
    const product = productByName.get(normalizedName(String(row.productName)))!;
    const quantity = Number(row.totalPcs ?? row.qty ?? row.pcsQty ?? 0);
    const unitPrice = Number(row.salesPrice ?? row.price ?? row.pcsSalesPrice ?? 0);
    const enteredTotal = row.total;
    const total = enteredTotal == null || String(enteredTotal).trim() === ""
      ? quantity * unitPrice
      : Number(enteredTotal);
    if (requireStockedProducts && (!Number.isFinite(unitPrice) || unitPrice <= 0)) {
      throw new StoreSaleAvailabilityError(`"${product.name}" needs a sale price before it can be sold.`);
    }
    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(unitPrice) ||
      unitPrice < 0 ||
      !Number.isFinite(total)
    ) {
      throw new Error(`Invalid quantity or price for ${product.name}.`);
    }
    return {
      productId: product.id,
      customName: product.name,
      quantity: Math.trunc(quantity),
      customPrice: unitPrice,
      unitPrice,
      costPrice: Number(row.costPrice) || undefined,
      total,
      inventoryDetails: JSON.parse(JSON.stringify(row)),
    };
  });
  const userId = await getWalkInCustomerId();
  const total = cartItems.reduce((sum, item) => sum + item.total, 0);

  return prisma.cart.create({
    data: {
      userId,
      total,
      status: "paid",
      channel: "store",
      customerName: customerName || undefined,
      staffName: staffName || undefined,
      staffId: staffId || undefined,
      staffActionAt: staffId ? new Date() : undefined,
      saleDate: date?.date
        ? new Date(date.date)
        : date?.to
          ? new Date(date.to)
          : date?.from
            ? new Date(date.from)
            : undefined,
      rangeFrom: date?.from ? new Date(date.from) : undefined,
      rangeTo: date?.to ? new Date(date.to) : undefined,
      paymentMethod: paymentMethod || undefined,
      cashPaid,
      posPayment,
      change,
      localSyncId,
      products: { create: cartItems },
    },
    include: { products: { include: { product: true } } },
  });
}
