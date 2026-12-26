const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");
const { PrismaClient } = require("@prisma/client");

const projectRoot = path.resolve(__dirname, "..");
const sharedEnv = fs.existsSync(path.join(projectRoot, ".env"))
  ? dotenv.parse(fs.readFileSync(path.join(projectRoot, ".env")))
  : {};
const localEnv = fs.existsSync(path.join(projectRoot, ".env.local"))
  ? dotenv.parse(fs.readFileSync(path.join(projectRoot, ".env.local")))
  : {};
const sourceUrl = process.env.MONGODB_URL2 || localEnv.MONGODB_URL2 || sharedEnv.MONGODB_URL2;
const targetUrl = process.env.MONGODB_URL || localEnv.MONGODB_URL || sharedEnv.MONGODB_URL;
const applyChanges = process.argv.includes("--apply");

if (!sourceUrl || !targetUrl) {
  throw new Error("Both the legacy and destination database connections must be configured.");
}
if (sourceUrl === targetUrl) {
  throw new Error("Legacy and destination database connections must be different.");
}

const source = new PrismaClient({ datasources: { db: { url: sourceUrl } } });
const target = new PrismaClient({ datasources: { db: { url: targetUrl } } });

const normalizeName = (value) => value.replace(/\s+/g, " ").trim().toLowerCase();
const nonEmpty = (value) => typeof value === "string" && value.trim().length > 0;
function recordCompleteness(product) {
  return [
    product.description,
    product.barcode,
    product.minimumQuantity,
    product.inventorySize,
    product.category?.name,
    product.brand?.name,
    product.regulatoryClassification,
    product.weight,
    product.numberPcs,
    product.form,
    ...(product.for || []),
    ...(product.activeIngredients || []).map((item) => item.name),
    ...(product.healthConcerns || []).map((item) => item.name),
  ].filter((value) => value !== null && value !== undefined && value !== "").length;
}

function mergeProducts(products, categoryIds, brandIds, ingredientIds, concernIds) {
  const sorted = [...products].sort((left, right) => recordCompleteness(right) - recordCompleteness(left));
  const primary = sorted[0];
  const pickValue = (key) => sorted.find((product) => product[key] !== null && product[key] !== undefined && product[key] !== "");
  const categoryId = categoryIds.get(normalizeName(primary.category?.name || ""));
  if (!categoryId) throw new Error(`A legacy category could not be mapped for "${primary.name}".`);

  const images = [...new Set(products.flatMap((product) =>
    Array.isArray(product.images)
      ? product.images.filter((image) => nonEmpty(image)).map((image) => image.trim())
      : []
  ))];
  const uniqueRelationIds = (relationName, idMap) => [...new Set(products.flatMap((product) =>
    (product[relationName] || [])
      .map((relation) => idMap.get(normalizeName(relation.name || "")))
      .filter(Boolean)
  ))];
  const timestamps = products.flatMap((product) =>
    [product.createdAt, product.updatedAt].filter((date) => date instanceof Date && !Number.isNaN(date.getTime()))
  );
  const createdAt = timestamps.length ? new Date(Math.min(...timestamps.map((date) => date.getTime()))) : undefined;
  const updatedAt = timestamps.length ? new Date(Math.max(...timestamps.map((date) => date.getTime()))) : undefined;
  const storeType = ["PHARMACY", "SUPERMARKET"].includes(primary.storeType) ? primary.storeType : "PHARMACY";
  const description = sorted
    .map((product) => product.description?.trim())
    .filter(Boolean)
    .sort((left, right) => right.length - left.length)[0];

  return {
    name: primary.name.replace(/\s+/g, " ").trim(),
    storeType,
    description,
    barcode: pickValue("barcode")?.barcode || undefined,
    minimumQuantity: pickValue("minimumQuantity")?.minimumQuantity ?? undefined,
    inventorySize: pickValue("inventorySize")?.inventorySize || undefined,
    categoryId,
    activeIngredientIds: uniqueRelationIds("activeIngredients", ingredientIds),
    scarce: sorted.find((product) => product.scarce !== null && product.scarce !== undefined)?.scarce,
    for: [...new Set(products.flatMap((product) => product.for || []).filter(nonEmpty))],
    brandId: brandIds.get(normalizeName(sorted.find((product) => product.brand?.name)?.brand?.name || "")) || undefined,
    price: 0,
    healthConcernIds: uniqueRelationIds("healthConcerns", concernIds),
    images,
    regulatoryClassification: pickValue("regulatoryClassification")?.regulatoryClassification || "OTC",
    requiresPrescription: products.some((product) => product.requiresPrescription),
    weight: pickValue("weight")?.weight || undefined,
    numberPcs: pickValue("numberPcs")?.numberPcs || undefined,
    form: pickValue("form")?.form || undefined,
    ...(createdAt ? { createdAt } : {}),
    ...(updatedAt ? { updatedAt } : {}),
  };
}

async function ensureNamedRecords(delegate, records, getCreateData) {
  const result = new Map();
  const existing = await delegate.findMany({ select: { id: true, name: true } });
  existing.forEach((record) => result.set(normalizeName(record.name), record.id));

  for (const record of records) {
    const name = record.name.replace(/\s+/g, " ").trim();
    const key = normalizeName(name);
    if (result.has(key)) continue;
    const created = await delegate.create({
      data: getCreateData(record, name),
      select: { id: true, name: true },
    });
    result.set(key, created.id);
  }
  return result;
}

async function importCatalog() {
  const [sourceProducts, sourceCategories, sourceDoYouKnow, sourcePacks, sourceOffers] = await Promise.all([
    source.product.findMany({
      where: { images: { isEmpty: false } },
      include: { category: true, brand: true, activeIngredients: true, healthConcerns: true },
    }),
    source.category.findMany({ orderBy: { name: "asc" } }),
    source.doYouKnow.findMany({ orderBy: { order: "asc" } }),
    source.healthPack.findMany({ orderBy: { name: "asc" } }),
    source.featuredProduct.findMany({ select: { productId: true, createdAt: true, updatedAt: true } }),
  ]);
  const imageProducts = sourceProducts.filter((product) =>
    Array.isArray(product.images) && product.images.some(nonEmpty)
  );
  const groups = new Map();
  for (const product of imageProducts) {
    if (!nonEmpty(product.name)) throw new Error("A legacy image-bearing product has no name.");
    const key = normalizeName(product.name);
    groups.set(key, [...(groups.get(key) || []), product]);
  }

  const targetProducts = await target.product.findMany({ select: { id: true, name: true } });
  const existingProductsByName = new Map();
  for (const product of targetProducts) {
    const key = normalizeName(product.name);
    if (existingProductsByName.has(key)) {
      throw new Error(`The destination contains duplicate product names matching "${product.name}".`);
    }
    existingProductsByName.set(key, product.id);
  }

  const plan = {
    sourceImageProducts: imageProducts.length,
    mergedProductNames: groups.size,
    duplicateRecordsMerged: imageProducts.length - groups.size,
    sourceCategories: sourceCategories.length,
    sourceDoYouKnow: sourceDoYouKnow.length,
    sourceHealthPacks: sourcePacks.length,
    sourceOffers: sourceOffers.length,
  };
  console.log(JSON.stringify({ mode: applyChanges ? "apply" : "dry-run", plan }, null, 2));
  if (!applyChanges) {
    console.log("No destination changes made. Rerun with --apply to import.");
    return;
  }

  const categoryIds = await ensureNamedRecords(
    target.category,
    sourceCategories,
    (category, name) => ({
      name,
      description: category.description || undefined,
      image: category.image || undefined,
      healthConcern: category.healthConcern || [],
    }),
  );
  const allProducts = [...groups.values()].flat();
  const ingredientRecords = new Map();
  const concernRecords = new Map();
  const brandRecords = new Map();
  for (const product of allProducts) {
    for (const ingredient of product.activeIngredients || []) {
      if (nonEmpty(ingredient.name)) ingredientRecords.set(normalizeName(ingredient.name), ingredient);
    }
    for (const concern of product.healthConcerns || []) {
      if (nonEmpty(concern.name)) concernRecords.set(normalizeName(concern.name), concern);
    }
    if (nonEmpty(product.brand?.name)) brandRecords.set(normalizeName(product.brand.name), product.brand);
  }

  const [ingredientIds, concernIds, brandIds] = await Promise.all([
    ensureNamedRecords(target.activeIngredient, [...ingredientRecords.values()], (item, name) => ({
      name,
      productIds: [],
    })),
    ensureNamedRecords(target.healthConcern, [...concernRecords.values()], (item, name) => ({
      name,
      productIds: [],
    })),
    ensureNamedRecords(target.brand, [...brandRecords.values()], (brand, name) => ({
      name,
      order: brand.order || 0,
    })),
  ]);

  const productIdsBySourceId = new Map();
  const productsToCreate = [];
  for (const [key, products] of groups) {
    const targetId = existingProductsByName.get(key);
    if (targetId) {
      products.forEach((product) => productIdsBySourceId.set(product.id, targetId));
      continue;
    }
    productsToCreate.push({ key, products, data: mergeProducts(products, categoryIds, brandIds, ingredientIds, concernIds) });
  }

  const batchSize = 12;
  for (let index = 0; index < productsToCreate.length; index += batchSize) {
    const batch = productsToCreate.slice(index, index + batchSize);
    const createdProducts = await Promise.all(batch.map(async ({ products, data }) => ({
      sourceIds: products.map((product) => product.id),
      targetId: (await target.product.create({ data, select: { id: true } })).id,
    })));
    createdProducts.forEach(({ sourceIds, targetId }) =>
      sourceIds.forEach((sourceId) => productIdsBySourceId.set(sourceId, targetId))
    );
    console.log(`Imported ${Math.min(index + batchSize, productsToCreate.length)} of ${productsToCreate.length} merged products.`);
  }

  let doYouKnowImported = 0;
  for (const item of sourceDoYouKnow) {
    const existing = await target.doYouKnow.findUnique({ where: { title: item.title }, select: { id: true } });
    if (existing) continue;
    await target.doYouKnow.create({
      data: {
        title: item.title,
        fact: item.fact,
        advice: item.advice || undefined,
        categoryTag: item.categoryTag || undefined,
        active: item.active,
        order: item.order,
        ...(item.createdAt ? { createdAt: item.createdAt } : {}),
        ...(item.updatedAt ? { updatedAt: item.updatedAt } : {}),
      },
    });
    doYouKnowImported += 1;
  }

  let packsImported = 0;
  let packProductsOmitted = 0;
  for (const pack of sourcePacks) {
    const existing = await target.healthPack.findUnique({ where: { name: pack.name }, select: { id: true } });
    if (existing) continue;
    const productIds = [...new Set(pack.productIds
      .map((productId) => productIdsBySourceId.get(productId))
      .filter(Boolean))];
    packProductsOmitted += pack.productIds.length - productIds.length;
    if (productIds.length === 0) continue;
    await target.healthPack.create({
      data: {
        name: pack.name,
        description: pack.description || undefined,
        image: pack.image || undefined,
        productIds,
        discount: pack.discount,
        categoryTag: pack.categoryTag || undefined,
        active: pack.active,
        ...(pack.createdAt ? { createdAt: pack.createdAt } : {}),
        ...(pack.updatedAt ? { updatedAt: pack.updatedAt } : {}),
      },
    });
    packsImported += 1;
  }

  let offersImported = 0;
  const importedOfferProductIds = new Set();
  for (const offer of sourceOffers) {
    const productId = productIdsBySourceId.get(offer.productId);
    if (!productId || importedOfferProductIds.has(productId)) continue;
    importedOfferProductIds.add(productId);
    const existing = await target.featuredProduct.findUnique({ where: { productId }, select: { id: true } });
    if (existing) continue;
    await target.featuredProduct.create({
      data: {
        productId,
        ...(offer.createdAt ? { createdAt: offer.createdAt } : {}),
        ...(offer.updatedAt ? { updatedAt: offer.updatedAt } : {}),
      },
    });
    offersImported += 1;
  }

  const [finalProducts, finalCategories, finalDoYouKnow, finalPacks, finalOffers] = await Promise.all([
    target.product.count(),
    target.category.count(),
    target.doYouKnow.count(),
    target.healthPack.count(),
    target.featuredProduct.count(),
  ]);
  console.log(JSON.stringify({
    imported: {
      products: productsToCreate.length,
      sourceProductRecordsMapped: productIdsBySourceId.size,
      categories: categoryIds.size,
      doYouKnow: doYouKnowImported,
      healthPacks: packsImported,
      offers: offersImported,
      healthPackProductReferencesOmitted: packProductsOmitted,
    },
    destinationCounts: {
      products: finalProducts,
      categories: finalCategories,
      doYouKnow: finalDoYouKnow,
      healthPacks: finalPacks,
      offers: finalOffers,
    },
  }, null, 2));
}

importCatalog()
  .catch((error) => {
    console.error("Legacy catalog import failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([source.$disconnect(), target.$disconnect()]);
  });
