#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const dotenv = require("dotenv");

const targetRoot = path.resolve(__dirname, "..");
const sourceRoot = process.env.HCVP_PROJECT_PATH
  ? path.resolve(process.env.HCVP_PROJECT_PATH)
  : path.resolve(__dirname, "..", "..", "..", "hcvp");
const applyChanges = process.argv.includes("--apply");
const linksOnly = process.argv.includes("--links-only");
const deleteDuplicateImageProducts = process.argv.includes("--delete-duplicate-image-products");
const maxImageProductUses = Number(
  process.argv.find((argument) => argument.startsWith("--max-image-product-uses="))?.split("=")[1] ?? 4
);
const excludeImageUrls = [...new Set(
  process.argv
    .filter((argument) => argument.startsWith("--exclude-image-url="))
    .map((argument) => argument.slice("--exclude-image-url=".length).trim())
    .filter(Boolean)
)];

if (!Number.isInteger(maxImageProductUses) || maxImageProductUses < 1) {
  throw new Error("--max-image-product-uses must be a positive integer.");
}

const categorySelections = [
  { name: "Beverages and Drinks", sourceNames: ["Beverages and Drinks"] },
  { name: "Canned & Packaged", sourceNames: ["Canned & Packaged"] },
  { name: "Dairy & Breakfast", sourceNames: ["Eggs, Dairy & Breakfast", "Dairy & Breakfast"] },
  { name: "Fats And Oils", sourceNames: ["Fats And Oils"] },
  { name: "Foreign & Premium Fruits", sourceNames: ["Foreign & Premium Fruits"] },
  { name: "Fruit Mixes", sourceNames: ["Fruit Mixes"] },
  { name: "Fruits", sourceNames: ["Fruits"] },
  { name: "Grains & Swallows", sourceNames: ["Grains & Swallows"] },
  { name: "Grains and cereals", sourceNames: ["Grains and cereals"] },
  { name: "Groceries", sourceNames: ["Groceries"] },
  { name: "Grocery & Pantry", sourceNames: ["Grocery & Pantry"] },
  { name: "Gum", sourceNames: ["Gum"] },
  { name: "Home Essentials", sourceNames: ["Home Essentials"] },
  { name: "Household Essentials", sourceNames: ["Household Essentials"] },
  { name: "Local Fruits", sourceNames: ["Local Fruits"] },
  { name: "Noodle Pasta & Instant", sourceNames: ["Noodle Pasta & Instant"] },
  { name: "Nuts And Seeds", sourceNames: ["Nuts And Seeds"] },
  { name: "Oils & Spices", sourceNames: ["Oils & Spices"] },
  { name: "Processed Grains & Floor", sourceNames: ["Processed Grains & Floor"] },
  { name: "Proteins & Seafood", sourceNames: ["Proteins & Seafood"] },
  { name: "Rice", sourceNames: ["Rice"] },
  { name: "Rice Meals", sourceNames: ["Rice Meals"] },
  { name: "Salad & Healthy Veg", sourceNames: ["Salad & Healthy Veg"] },
  { name: "Salad Mixes", sourceNames: ["Salad Mixes"] },
  { name: "Sauces Pastes & Condiments", sourceNames: ["Sauces Pastes & Condiments"] },
  { name: "Seasoning And Condiments", sourceNames: ["Seasoning And Condiments"] },
  { name: "Snacks & Packaged Food", sourceNames: ["Snacks & Packaged Food"] },
  { name: "Spice Mixes & Herbs", sourceNames: ["Spice Mixes & Herbs"] },
  { name: "Spice Mixes & Herbs (Dry)", sourceNames: ["Spice Mixes & Herbs (Dry)"] },
  { name: "Spices", sourceNames: ["Spices"] },
  { name: "Spices And Herbs", sourceNames: ["Spices And Herbs"] },
  { name: "Vegetable & Cooking Oils", sourceNames: ["Vegetable & Cooking Oils"] },
  { name: "Wines & Spirits", sourceNames: ["Wines & Spirits"] },
  { name: "Body Care", sourceNames: ["Body Care"] },
  { name: "Shampoo", sourceNames: ["Shampoo"] },
  { name: "Skin Care", sourceNames: ["Skin Care"] },
  { name: "Toiletries", sourceNames: ["Toiletries"] },
  { name: "Washing & Bathing", sourceNames: ["Washing & Bathing"] },
];

function readProjectEnv(projectRoot) {
  const env = {};
  for (const filename of [".env", ".env.local"]) {
    const filepath = path.join(projectRoot, filename);
    if (fs.existsSync(filepath)) {
      Object.assign(env, dotenv.parse(fs.readFileSync(filepath)));
    }
  }
  return env;
}

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function uniqueStrings(values) {
  return [...new Set(values.filter((value) => typeof value === "string").map((value) => value.trim()).filter(Boolean))];
}

function bestString(values) {
  return uniqueStrings(values).sort((a, b) => b.length - a.length || a.localeCompare(b))[0] || null;
}

function getPrimaryImageUrl(records) {
  const sortedRecords = [...records].sort((a, b) => a.id.localeCompare(b.id));
  return uniqueStrings(sortedRecords.flatMap((product) => product.thumbnailUrls || []))[0]
    || uniqueStrings(sortedRecords.flatMap((product) => product.images || []))[0]
    || null;
}

function isCloudinaryImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "res.cloudinary.com";
  } catch {
    return false;
  }
}

async function fingerprintImageUrls(urls) {
  const uniqueUrls = uniqueStrings(urls);
  const identityByUrl = new Map();
  const cloudinaryUrls = uniqueUrls.filter(isCloudinaryImageUrl);
  const failures = [];
  let next = 0;

  const worker = async () => {
    while (next < cloudinaryUrls.length) {
      const url = cloudinaryUrls[next++];
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!response.ok) throw new Error(`Image request returned ${response.status}.`);
        if (!response.headers.get("content-type")?.startsWith("image/")) {
          throw new Error("URL did not return an image.");
        }
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length > 20 * 1024 * 1024) throw new Error("Image exceeds the 20 MB fingerprint limit.");
        identityByUrl.set(url, `sha256:${createHash("sha256").update(bytes).digest("hex")}`);
      } catch (error) {
        failures.push({ url, message: error instanceof Error ? error.message : String(error) });
      }
    }
  };

  await Promise.all(Array.from({ length: 8 }, worker));
  for (const url of uniqueUrls) {
    if (!identityByUrl.has(url)) identityByUrl.set(url, `url:${url}`);
  }

  return { identityByUrl, failures };
}

function getBrandName(product) {
  return bestString([product.brand, product.brandData?.name]);
}

function getProductIngredients(product) {
  return uniqueStrings([
    ...(product.activeIngredients || []),
    ...(product.activeIngredientRefs || []).map((ingredient) => ingredient.name),
  ]);
}

function getProductHealthConcerns(product) {
  return uniqueStrings((product.healthConcerns || []).map((concern) => concern.name));
}

async function ensureNamedEntities(delegate, names, extraData = {}) {
  const rows = await delegate.findMany({ select: { id: true, name: true } });
  const byName = new Map(rows.map((row) => [normalize(row.name), row]));
  const missing = new Map();

  for (const name of names) {
    const key = normalize(name);
    if (!byName.has(key) && !missing.has(key)) missing.set(key, name);
  }

  const values = [...missing.values()];
  for (let index = 0; index < values.length; index += 20) {
    const created = await Promise.all(
      values.slice(index, index + 20).map((name) =>
        delegate.create({ data: { name, ...extraData } })
      )
    );
    for (const row of created) byName.set(normalize(row.name), row);
  }

  return byName;
}

async function getProductReferences(target, productIds) {
  const [productCategory, stock, cartItems, featuredProduct, priceFeedback, bulkPrice, stockCountLine, productShelf, productVendor, wishlist, heavilyDiscountedProduct, review, activeIngredientRefs, healthConcernRefs, healthPackRefs, shopkiteImport, migrationProductLink] = await Promise.all([
    target.productCategory.count({ where: { productId: { in: productIds } } }),
    target.stock.count({ where: { productId: { in: productIds } } }),
    target.cartItem.count({ where: { productId: { in: productIds } } }),
    target.featuredProduct.count({ where: { productId: { in: productIds } } }),
    target.priceFeedback.count({ where: { productId: { in: productIds } } }),
    target.bulkPrice.count({ where: { productId: { in: productIds } } }),
    target.stockCountLine.count({ where: { productId: { in: productIds } } }),
    target.productShelf.count({ where: { productId: { in: productIds } } }),
    target.productVendor.count({ where: { productId: { in: productIds } } }),
    target.wishlist.count({ where: { productId: { in: productIds } } }),
    target.heavilyDiscountedProduct.count({ where: { productId: { in: productIds } } }),
    target.review.count({ where: { productId: { in: productIds } } }),
    target.activeIngredient.count({ where: { productIds: { hasSome: productIds } } }),
    target.healthConcern.count({ where: { productIds: { hasSome: productIds } } }),
    target.healthPack.count({ where: { productIds: { hasSome: productIds } } }),
    target.shopkiteImport.count({ where: { productId: { in: productIds } } }),
    target.migrationProductLink.count({ where: { targetProductId: { in: productIds } } }),
  ]);
  return {
    productCategory,
    stock,
    cartItems,
    featuredProduct,
    priceFeedback,
    bulkPrice,
    stockCountLine,
    productShelf,
    productVendor,
    wishlist,
    heavilyDiscountedProduct,
    review,
    activeIngredientRefs,
    healthConcernRefs,
    healthPackRefs,
    shopkiteImport,
    migrationProductLink,
  };
}

async function main() {
  const targetEnv = readProjectEnv(targetRoot);
  const sourceEnv = readProjectEnv(sourceRoot);
  if (!targetEnv.MONGODB_URL || !sourceEnv.MONGODB_URL) {
    throw new Error("Both projects must have MONGODB_URL configured in their env files.");
  }

  const TargetPrismaClient = require(path.join(targetRoot, "node_modules", "@prisma", "client")).PrismaClient;
  const SourcePrismaClient = require(path.join(sourceRoot, "node_modules", "@prisma", "client")).PrismaClient;
  const target = new TargetPrismaClient({ datasources: { db: { url: targetEnv.MONGODB_URL } } });
  const source = new SourcePrismaClient({ datasources: { db: { url: sourceEnv.MONGODB_URL } } });

  try {
    const sourceCategoryNames = [...new Set(categorySelections.flatMap((selection) => selection.sourceNames))];
    const sourceCategories = await source.category.findMany({
      where: { name: { in: sourceCategoryNames } },
      select: { id: true, name: true, description: true, image: true },
    });
    const sourceCategoriesByName = new Map();
    for (const category of sourceCategories) {
      const rows = sourceCategoriesByName.get(category.name) || [];
      rows.push(category);
      sourceCategoriesByName.set(category.name, rows);
    }

    for (const selection of categorySelections) {
      if (!selection.sourceNames.some((name) => sourceCategoriesByName.has(name))) {
        throw new Error(`Source category not found for "${selection.name}".`);
      }
    }

    const sourceCategoryToTargetName = new Map();
    for (const selection of categorySelections) {
      for (const sourceName of selection.sourceNames) {
        for (const category of sourceCategoriesByName.get(sourceName) || []) {
          sourceCategoryToTargetName.set(category.id, selection.name);
        }
      }
    }
    const sourceCategoryIds = [...sourceCategoryToTargetName.keys()];
    const targetCategoryNames = categorySelections.map((selection) => selection.name);

    const sourceProducts = await source.product.findMany({
      where: {
        OR: [
          { categoryId: { in: sourceCategoryIds } },
          { productCategories: { some: { categoryId: { in: sourceCategoryIds } } } },
        ],
      },
      select: {
        id: true,
        name: true,
        description: true,
        shortDescription: true,
        tags: true,
        barcode: true,
        activeIngredients: true,
        activeIngredientRefs: { select: { name: true } },
        activeIngredientIds: true,
        healthConcerns: { select: { name: true } },
        healthConcernIds: true,
        scarce: true,
        for: true,
        brand: true,
        brandData: { select: { name: true } },
        images: true,
        thumbnailUrls: true,
        regulatoryClassification: true,
        requiresPrescription: true,
        weight: true,
        categoryId: true,
        productCategories: {
          where: { categoryId: { in: sourceCategoryIds } },
          select: { categoryId: true },
        },
      },
    });

    const productGroups = new Map();
    for (const product of sourceProducts) {
      const key = normalize(product.name);
      const group = productGroups.get(key) || {
        records: [],
        categoryNames: new Set(),
        images: new Set(),
      };
      group.records.push(product);
      if (sourceCategoryToTargetName.has(product.categoryId)) {
        group.categoryNames.add(sourceCategoryToTargetName.get(product.categoryId));
      }
      for (const link of product.productCategories) {
        const categoryName = sourceCategoryToTargetName.get(link.categoryId);
        if (categoryName) group.categoryNames.add(categoryName);
      }
      for (const image of product.images || []) {
        if (typeof image === "string" && image.trim()) group.images.add(image.trim());
      }
      productGroups.set(key, group);
    }
    const sourceGroupsWithImageIssues = new Set(
      [...productGroups]
        .filter(([, group]) =>
          group.records.some((product) =>
            (product.tags || []).some((tag) =>
              ["wrong image", "image error"].includes(normalize(tag))
            )
          )
        )
        .map(([key]) => key)
    );
    const sourceGroupsEligibleForImport = new Map(
      [...productGroups].filter(([key]) => !sourceGroupsWithImageIssues.has(key))
    );

    const targetCategoriesBefore = await target.category.findMany({
      where: { name: { in: targetCategoryNames } },
      select: { id: true, name: true, description: true, image: true },
    });
    const targetCategoryCounts = new Map();
    for (const category of targetCategoriesBefore) {
      targetCategoryCounts.set(category.name, (targetCategoryCounts.get(category.name) || 0) + 1);
    }
    const duplicateTargetCategories = [...targetCategoryCounts].filter(([, count]) => count > 1);
    if (duplicateTargetCategories.length > 0) {
      throw new Error(`Destination has duplicate category rows that need manual reconciliation: ${duplicateTargetCategories.map(([name]) => name).join(", ")}`);
    }

    const targetProductsBefore = await target.product.findMany({
      select: {
        id: true,
        name: true,
        storeType: true,
        categoryId: true,
        brandId: true,
        activeIngredientIds: true,
        healthConcernIds: true,
        images: true,
        description: true,
        shortDescription: true,
        tags: true,
        thumbnailUrls: true,
        barcode: true,
        scarce: true,
        for: true,
        regulatoryClassification: true,
        requiresPrescription: true,
        weight: true,
      },
    });
    const sourcePrimaryImages = new Map(
      [...sourceGroupsEligibleForImport].map(([key, group]) => [key, getPrimaryImageUrl(group.records)])
    );
    const targetPrimaryImages = new Map(
      targetProductsBefore
        .filter((product) =>
          product.storeType === "SUPERMARKET"
          && !(product.tags || []).some((tag) => normalize(tag) === "image error")
        )
        .map((product) => [product.id, getPrimaryImageUrl([product])])
    );
    const { identityByUrl, failures: imageFingerprintFailures } = await fingerprintImageUrls([
      ...sourcePrimaryImages.values(),
      ...targetPrimaryImages.values(),
      ...excludeImageUrls,
    ]);
    const identityForUrl = (url) => identityByUrl.get(url) || `url:${url}`;
    const requestedExcludedImageIdentities = new Set(excludeImageUrls.map(identityForUrl));
    const imageUseGroups = new Map();
    for (const [groupKey, imageUrl] of sourcePrimaryImages) {
      if (!imageUrl) continue;
      const identity = identityForUrl(imageUrl);
      const groupKeys = imageUseGroups.get(identity) || new Set();
      groupKeys.add(groupKey);
      imageUseGroups.set(identity, groupKeys);
    }
    const duplicateImageGroups = [...imageUseGroups]
      .filter(([, groupKeys]) => groupKeys.size > maxImageProductUses)
      .map(([identity, groupKeys]) => ({ identity, groupKeys }));
    const duplicateImageIdentities = new Set(duplicateImageGroups.map((group) => group.identity));
    const excludedImageIdentities = new Set([
      ...duplicateImageIdentities,
      ...requestedExcludedImageIdentities,
    ]);
    const excludedSourceGroups = new Map();
    for (const [groupKey, imageUrl] of sourcePrimaryImages) {
      if (!imageUrl) continue;
      const identity = identityForUrl(imageUrl);
      if (duplicateImageIdentities.has(identity)) {
        excludedSourceGroups.set(groupKey, "image used by more than the configured product limit");
      } else if (requestedExcludedImageIdentities.has(identity)) {
        excludedSourceGroups.set(groupKey, "image explicitly excluded by URL");
      }
    }
    const importGroups = new Map(
      [...sourceGroupsEligibleForImport].filter(([groupKey]) => !excludedSourceGroups.has(groupKey))
    );
    const productsToPrune = targetProductsBefore.filter((product) => {
      if (product.storeType !== "SUPERMARKET") return false;
      const imageUrl = targetPrimaryImages.get(product.id);
      return imageUrl && excludedImageIdentities.has(identityForUrl(imageUrl));
    });
    const productsToPruneIds = productsToPrune.map((product) => product.id);
    const productPruneReferences = productsToPruneIds.length > 0
      ? await getProductReferences(target, productsToPruneIds)
      : {};
    const targetProductsByName = new Map();
    for (const product of targetProductsBefore) {
      const key = normalize(product.name);
      const rows = targetProductsByName.get(key) || [];
      rows.push(product);
      targetProductsByName.set(key, rows);
    }

    const matchingTargetGroups = [...importGroups.keys()].filter((key) => targetProductsByName.has(key));
    const ambiguousTargetMatches = matchingTargetGroups.filter((key) => targetProductsByName.get(key).length > 1);
    if (ambiguousTargetMatches.length > 0) {
      throw new Error(`Destination has multiple products matching these normalized names (${ambiguousTargetMatches.length}); import stopped to avoid modifying the wrong records.`);
    }

    const memberships = [...importGroups.values()].reduce(
      (total, group) => total + group.categoryNames.size,
      0
    );
    const categoryGroups = new Map();
    for (const category of sourceCategories) {
      const targetName = sourceCategoryToTargetName.get(category.id);
      const rows = categoryGroups.get(targetName) || [];
      rows.push(category);
      categoryGroups.set(targetName, rows);
    }
    const plannedCategories = targetCategoryNames.length;
    const plannedLinks = memberships - importGroups.size;
    const groupsWithoutImages = [...importGroups.values()].filter((group) => group.images.size === 0).length;
    const duplicateSourceGroups = [...productGroups.values()].filter((group) => group.records.length > 1).length;
    const duplicateImageSamples = duplicateImageGroups.slice(0, 20).map(({ identity, groupKeys }) => ({
      imageFingerprint: identity.startsWith("sha256:") ? identity.slice("sha256:".length) : "URL-only",
      productUses: groupKeys.size,
      products: [...groupKeys].slice(0, 8).map((key) => productGroups.get(key)?.records[0]?.name),
    }));

    console.log(JSON.stringify({
      mode: applyChanges ? "apply" : "dry-run",
      linksOnly,
      sourceCategoryRecords: sourceCategories.length,
      consolidatedCategories: plannedCategories,
      categoriesToCreate: plannedCategories - targetCategoriesBefore.length,
      sourceProductRecords: sourceProducts.length,
      sourceProductGroups: productGroups.size,
      sourceGroupsSkippedForImageIssues: sourceGroupsWithImageIssues.size,
      mergedProductGroups: importGroups.size,
      duplicateSourceProductGroups: duplicateSourceGroups,
      maxPrimaryImageUses: maxImageProductUses,
      duplicatePrimaryImageGroups: duplicateImageGroups.length,
      productsSkippedForDuplicateImages: [...excludedSourceGroups.values()].filter((reason) => reason.startsWith("image used")).length,
      productsSkippedForExplicitImageExclusions: [...excludedSourceGroups.values()].filter((reason) => reason.startsWith("image explicitly")).length,
      explicitImageExclusions: excludeImageUrls.length,
      cloudinaryImageFingerprintFailures: imageFingerprintFailures.length,
      duplicateImageSamples,
      targetProductsUsingExcludedImages: productsToPrune.length,
      targetProductReferences: productPruneReferences,
      deleteDuplicateImageProducts: deleteDuplicateImageProducts,
      productsWithoutImagesAfterMerge: groupsWithoutImages,
      productsMatchingExistingDestination: matchingTargetGroups.length,
      categoryMemberships: memberships,
      secondaryCategoryLinks: plannedLinks,
    }, null, 2));

    if (!applyChanges) {
      console.log("No data changed. Re-run with --apply to perform this import.");
      return;
    }

    if (imageFingerprintFailures.length > 0) {
      throw new Error(
        `Import stopped because ${imageFingerprintFailures.length} Cloudinary image URLs could not be fingerprinted.`
      );
    }

    if (deleteDuplicateImageProducts && productsToPruneIds.length > 0) {
      const blockingReferences = Object.fromEntries(
        Object.entries(productPruneReferences).filter(
          ([name, count]) => name !== "productCategory" && count > 0
        )
      );
      if (Object.keys(blockingReferences).length > 0) {
        throw new Error(
          `Duplicate-image product deletion stopped because products have non-category references: ${JSON.stringify(blockingReferences)}.`
        );
      }

      const deletion = await target.$transaction(async (transaction) => {
        const currentProducts = await transaction.product.findMany({
          where: { id: { in: productsToPruneIds }, storeType: "SUPERMARKET" },
          select: { id: true },
        });
        if (currentProducts.length !== productsToPruneIds.length) {
          throw new Error("Duplicate-image product set changed after the dry-run check.");
        }
        const links = await transaction.productCategory.deleteMany({
          where: { productId: { in: productsToPruneIds } },
        });
        const deleted = await transaction.product.deleteMany({
          where: { id: { in: productsToPruneIds }, storeType: "SUPERMARKET" },
        });
        if (deleted.count !== productsToPruneIds.length) {
          throw new Error(`Expected to delete ${productsToPruneIds.length} duplicate-image products, deleted ${deleted.count}.`);
        }
        return { deletedProducts: deleted.count, removedCategoryLinks: links.count };
      });
      console.log(JSON.stringify({ duplicateImageCleanup: deletion }, null, 2));
    }

    const targetCategoryByName = new Map(targetCategoriesBefore.map((category) => [category.name, category]));
    let createdCategories = 0;
    for (const selection of categorySelections) {
      const sourceRows = categoryGroups.get(selection.name) || [];
      const description = bestString(sourceRows.map((category) => category.description));
      const image = bestString(sourceRows.map((category) => category.image));
      const existing = targetCategoryByName.get(selection.name);

      if (existing) {
        const data = {};
        if (!existing.description && description) data.description = description;
        if (!existing.image && image) data.image = image;
        if (Object.keys(data).length > 0) {
          targetCategoryByName.set(
            selection.name,
            await target.category.update({ where: { id: existing.id }, data })
          );
        }
      } else {
        const created = await target.category.create({
          data: { name: selection.name, description, image },
        });
        targetCategoryByName.set(selection.name, created);
        createdCategories += 1;
      }
    }

    const brandNames = [];
    const ingredientNames = [];
    const healthConcernNames = [];
    for (const group of importGroups.values()) {
      for (const product of group.records) {
        const brandName = getBrandName(product);
        if (brandName) brandNames.push(brandName);
        ingredientNames.push(...getProductIngredients(product));
        healthConcernNames.push(...getProductHealthConcerns(product));
      }
    }

    let brandByName = new Map();
    let ingredientByName = new Map();
    let healthConcernByName = new Map();
    if (!linksOnly) {
      [brandByName, ingredientByName, healthConcernByName] = await Promise.all([
        ensureNamedEntities(target.brand, brandNames),
        ensureNamedEntities(target.activeIngredient, ingredientNames, { productIds: [] }),
        ensureNamedEntities(target.healthConcern, healthConcernNames, { productIds: [] }),
      ]);
    }

    const getEntityIds = (names, entities) =>
      [...new Set(names.map((name) => entities.get(normalize(name))?.id).filter(Boolean))];
    const productIdsByGroup = new Map();
    let createdProducts = 0;
    let updatedProducts = 0;
    const groups = [...importGroups.entries()];

    if (linksOnly) {
      for (const [key] of groups) {
        const existingProducts = (targetProductsByName.get(key) || [])
          .filter((product) => product.storeType === "SUPERMARKET");
        if (existingProducts.length !== 1) {
          throw new Error(
            `Links-only import expected one existing Supermarket product for "${key}", found ${existingProducts.length}.`
          );
        }
        productIdsByGroup.set(key, { productId: existingProducts[0].id });
      }
    } else {
      for (let index = 0; index < groups.length; index += 20) {
        for (const [key, group] of groups.slice(index, index + 20)) {
        group.records.sort((a, b) => a.id.localeCompare(b.id));
        const records = group.records;
        const categoryNames = [...group.categoryNames].sort((a, b) => a.localeCompare(b));
        if (categoryNames.length === 0) {
          throw new Error(`No selected category membership was resolved for "${records[0].name}".`);
        }
        const primarySourceCategory = records
          .map((product) => sourceCategoryToTargetName.get(product.categoryId))
          .find((name) => name && group.categoryNames.has(name));
        const primaryCategoryName = primarySourceCategory || categoryNames[0];
        const primaryCategory = targetCategoryByName.get(primaryCategoryName);
        const name = bestString(records.map((product) => product.name));
        const description = bestString(records.map((product) => product.description));
        const shortDescription = bestString(records.map((product) => product.shortDescription));
        const barcode = bestString(records.map((product) => product.barcode));
        const weight = bestString(records.map((product) => product.weight));
        const sourceBrandName = bestString(records.map(getBrandName));
        const sourceBrand = sourceBrandName ? brandByName.get(normalize(sourceBrandName)) : null;
        const activeIngredientIds = getEntityIds(
          records.flatMap(getProductIngredients),
          ingredientByName
        );
        const healthConcernIds = getEntityIds(
          records.flatMap(getProductHealthConcerns),
          healthConcernByName
        );
        const sourceFor = uniqueStrings(records.flatMap((product) => product.for || []));
        const sourceImages = [...group.images];
        const sourceTags = uniqueStrings(records.flatMap((product) => product.tags || []));
        const sourceThumbnailUrls = uniqueStrings(records.flatMap((product) => product.thumbnailUrls || []));
        const sourceRegulatoryClassification = bestString(
          records.map((product) => product.regulatoryClassification)
        );
        const sourceRequiresPrescription = records.some((product) => product.requiresPrescription === true);
        const sourceScarce = records.some((product) => product.scarce === true)
          ? true
          : records.some((product) => product.scarce === false)
            ? false
            : null;
        const existing = targetProductsByName.get(key)?.[0];
        const existingHasImageError = (existing?.tags || [])
          .some((tag) => normalize(tag) === "image error");
        const activeIngredientConnect = (ids) => ids.map((id) => ({ id }));
        const healthConcernConnect = (ids) => ids.map((id) => ({ id }));
        let targetProduct;

        if (existing) {
          const data = {
            storeType: "SUPERMARKET",
            category: { connect: { id: primaryCategory.id } },
            images: existingHasImageError
              ? sourceImages
              : uniqueStrings([...(existing.images || []), ...sourceImages]),
            tags: uniqueStrings([
              ...(existing.tags || []).filter((tag) => normalize(tag) !== "image error"),
              ...sourceTags,
            ]),
            thumbnailUrls: existingHasImageError
              ? sourceThumbnailUrls
              : uniqueStrings([...(existing.thumbnailUrls || []), ...sourceThumbnailUrls]),
            for: uniqueStrings([...(existing.for || []), ...sourceFor]),
            activeIngredients: {
              set: activeIngredientConnect([...new Set([...(existing.activeIngredientIds || []), ...activeIngredientIds])]),
            },
            healthConcerns: {
              set: healthConcernConnect([...new Set([...(existing.healthConcernIds || []), ...healthConcernIds])]),
            },
          };
          if (description && (!existing.description || description.length > existing.description.length)) {
            data.description = description;
          }
          if (shortDescription && (!existing.shortDescription || shortDescription.length > existing.shortDescription.length)) {
            data.shortDescription = shortDescription;
          }
          if (!existing.barcode && barcode) data.barcode = barcode;
          if (!existing.weight && weight) data.weight = weight;
          if (existing.scarce == null && sourceScarce != null) data.scarce = sourceScarce;
          if (sourceRequiresPrescription && !existing.requiresPrescription) data.requiresPrescription = true;
          if (!existing.regulatoryClassification && sourceRegulatoryClassification) {
            data.regulatoryClassification = sourceRegulatoryClassification;
          }
          if (!existing.brandId && sourceBrand) data.brand = { connect: { id: sourceBrand.id } };
          targetProduct = await target.product.update({ where: { id: existing.id }, data });
          updatedProducts += 1;
        } else {
          const data = {
            name,
            storeType: "SUPERMARKET",
            category: { connect: { id: primaryCategory.id } },
            price: 0,
            images: sourceImages,
            tags: sourceTags,
            thumbnailUrls: sourceThumbnailUrls,
            for: sourceFor,
            activeIngredients: { connect: activeIngredientConnect(activeIngredientIds) },
            healthConcerns: { connect: healthConcernConnect(healthConcernIds) },
            requiresPrescription: sourceRequiresPrescription,
            regulatoryClassification: sourceRegulatoryClassification || "OTC",
          };
          if (description) data.description = description;
          if (shortDescription) data.shortDescription = shortDescription;
          if (barcode) data.barcode = barcode;
          if (weight) data.weight = weight;
          if (sourceScarce != null) data.scarce = sourceScarce;
          if (sourceBrand) data.brand = { connect: { id: sourceBrand.id } };
          targetProduct = await target.product.create({ data });
          createdProducts += 1;
        }

        productIdsByGroup.set(key, { productId: targetProduct.id });
        }
        console.log(`Processed ${Math.min(index + 20, groups.length)} of ${groups.length} merged products.`);
      }
    }

    const desiredLinks = [];
    for (const [key, group] of importGroups) {
      const product = productIdsByGroup.get(key);
      for (const categoryName of group.categoryNames) {
        const categoryId = targetCategoryByName.get(categoryName).id;
        const primaryCategoryId = targetCategoryByName.get(
          recordsPrimaryCategory(group, sourceCategoryToTargetName)
        )?.id;
        if (categoryId !== primaryCategoryId) {
          desiredLinks.push({ productId: product.productId, categoryId });
        }
      }
    }

    const destinationProductIds = [...new Set(desiredLinks.map((link) => link.productId))];
    const destinationCategoryIds = [...new Set(desiredLinks.map((link) => link.categoryId))];
    const existingLinks = destinationProductIds.length > 0
      ? await target.productCategory.findMany({
          where: {
            productId: { in: destinationProductIds },
            categoryId: { in: destinationCategoryIds },
          },
          select: { productId: true, categoryId: true },
        })
      : [];
    const existingLinkKeys = new Set(existingLinks.map((link) => `${link.productId}:${link.categoryId}`));
    const newLinks = desiredLinks.filter(
      (link) => !existingLinkKeys.has(`${link.productId}:${link.categoryId}`)
    );
    let createdLinks = 0;
    for (let index = 0; index < newLinks.length; index += 500) {
      const result = await target.productCategory.createMany({
        data: newLinks.slice(index, index + 500),
      });
      createdLinks += result.count;
    }

    const [supermarketProducts, allProducts, finalCategories] = await Promise.all([
      target.product.count({ where: { storeType: "SUPERMARKET" } }),
      target.product.count(),
      target.category.count({ where: { name: { in: targetCategoryNames } } }),
    ]);
    console.log(JSON.stringify({
      result: "complete",
      sourceProductRecords: sourceProducts.length,
      sourceProductGroups: productGroups.size,
      consolidatedProducts: importGroups.size,
      createdProducts,
      updatedProducts,
      createdSecondaryCategoryLinks: createdLinks,
      importedProductPrices: 0,
      importedStoreType: "SUPERMARKET",
      createdCategories,
      consolidatedCategories: categoryGroups.size,
      destinationSelectedCategories: finalCategories,
      destinationSupermarketProducts: supermarketProducts,
      destinationAllProducts: allProducts,
    }, null, 2));
  } finally {
    await Promise.all([source.$disconnect(), target.$disconnect()]);
  }
}

function recordsPrimaryCategory(group, sourceCategoryToTargetName) {
  for (const product of group.records) {
    const name = sourceCategoryToTargetName.get(product.categoryId);
    if (name && group.categoryNames.has(name)) return name;
  }
  return [...group.categoryNames].sort((a, b) => a.localeCompare(b))[0];
}

main().catch((error) => {
  console.error("Supermarket catalog import failed:", error.message);
  process.exitCode = 1;
});
