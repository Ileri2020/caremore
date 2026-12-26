#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { createHash } = require("node:crypto");
const dotenv = require("dotenv");

const targetRoot = path.resolve(__dirname, "..");
const sourceRoot = process.env.HCVP_PROJECT_PATH
  ? path.resolve(process.env.HCVP_PROJECT_PATH)
  : path.resolve(__dirname, "..", "..", "..", "hcvp");
const applyChanges = process.argv.includes("--apply");
const allowIncompleteScan = process.argv.includes("--allow-incomplete-scan");
const keepDownloads = process.argv.includes("--keep-downloads");
const maxImageProductUses = Number(
  process.argv.find((argument) => argument.startsWith("--max-image-product-uses="))?.split("=")[1] ?? 4
);
const downloadDirArg = process.argv.find((argument) => argument.startsWith("--download-dir="));
const downloadDir = downloadDirArg
  ? path.resolve(downloadDirArg.slice("--download-dir=".length))
  : path.join(os.tmpdir(), "caremore-hcvp-image-duplicate-scan");
const forcedImageUrls = [...new Set(
  process.argv
    .filter((argument) => argument.startsWith("--force-image-url="))
    .map((argument) => argument.slice("--force-image-url=".length).trim())
    .filter(Boolean)
)];
const wrongImageTag = "wrong image";
const imageErrorTag = "image error";
const maximumImageBytes = 20 * 1024 * 1024;
const imageFetchConcurrency = 8;
const allowedImageHosts = new Set([
  "res.cloudinary.com",
  "d3ckuu7lxvlwp2.cloudfront.net",
  "pp-new-node-medusa-prod-bucket.s3.us-east-1.amazonaws.com",
  "medusadev-2.pricepally.com",
  "onehealthng.com",
]);

if (!Number.isInteger(maxImageProductUses) || maxImageProductUses < 1) {
  throw new Error("--max-image-product-uses must be a positive integer.");
}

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

function uniqueStrings(values) {
  return [...new Set(
    values
      .filter((value) => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean)
  )];
}

function normalize(value) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function getImageUrls(product) {
  return uniqueStrings([...(product.images || []), ...(product.thumbnailUrls || [])]);
}

function isAllowedImageUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && allowedImageHosts.has(url.hostname);
  } catch {
    return false;
  }
}

function getFetchableImageUrl(value) {
  const url = new URL(value);
  if (url.protocol === "http:") url.protocol = "https:";
  return url.toString();
}

function getProductImageReferences(products) {
  const references = new Map();
  for (const product of products) {
    for (const url of getImageUrls(product)) {
      const productIds = references.get(url) || new Set();
      productIds.add(product.id);
      references.set(url, productIds);
    }
  }
  return references;
}

async function downloadImagesLocally(urls) {
  await fs.promises.mkdir(downloadDir, { recursive: true });
  const imageByUrl = new Map();
  const failures = [];
  const unsupportedUrls = [];
  const allowedUrls = [];

  for (const url of urls) {
    if (isAllowedImageUrl(url)) allowedUrls.push(url);
    else unsupportedUrls.push(url);
  }

  let next = 0;
  const worker = async () => {
    while (next < allowedUrls.length) {
      const url = allowedUrls[next++];
      const filename = `${createHash("sha256").update(url).digest("hex")}.image`;
      const filepath = path.join(downloadDir, filename);
      try {
        let bytes;
        if (fs.existsSync(filepath)) {
          bytes = await fs.promises.readFile(filepath);
        } else {
          const response = await fetch(getFetchableImageUrl(url), {
            signal: AbortSignal.timeout(20000),
          });
          if (!response.ok) throw new Error(`Image request returned ${response.status}.`);
          if (!response.headers.get("content-type")?.startsWith("image/")) {
            throw new Error("URL did not return an image.");
          }
          bytes = Buffer.from(await response.arrayBuffer());
          if (bytes.length > maximumImageBytes) {
            throw new Error("Image exceeds the 20 MB download limit.");
          }
          await fs.promises.writeFile(filepath, bytes, { flag: "wx" });
        }
        if (bytes.length > maximumImageBytes) {
          throw new Error("Cached image exceeds the 20 MB download limit.");
        }
        imageByUrl.set(url, {
          filepath,
          hash: createHash("sha256").update(bytes).digest("hex"),
          size: bytes.length,
        });
      } catch (error) {
        failures.push({
          urlHash: createHash("sha256").update(url).digest("hex"),
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }
  };

  await Promise.all(Array.from({ length: imageFetchConcurrency }, worker));
  return { imageByUrl, failures, unsupportedUrls };
}

async function verifyHashGroupsByExactBytes(hashToUrls, imageByUrl) {
  const verifiedGroups = new Map();
  for (const [hash, urls] of hashToUrls) {
    const [firstUrl, ...otherUrls] = urls;
    const firstBytes = await fs.promises.readFile(imageByUrl.get(firstUrl).filepath);
    for (const url of otherUrls) {
      const bytes = await fs.promises.readFile(imageByUrl.get(url).filepath);
      if (!firstBytes.equals(bytes)) {
        throw new Error(`SHA-256 collision or altered local image detected for ${hash}.`);
      }
    }
    verifiedGroups.set(hash, {
      urls,
      bytes: firstBytes.length,
    });
  }
  return verifiedGroups;
}

async function getProductReferences(target, productIds) {
  const [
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
  ] = await Promise.all([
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

async function appendTags(delegate, productsById, tagsByProductId) {
  const updates = [];
  for (const [productId, tagsToAdd] of tagsByProductId) {
    const product = productsById.get(productId);
    if (!product) continue;
    const tags = uniqueStrings(product.tags || []);
    const existingTags = new Set(tags.map(normalize));
    const newTags = [...tagsToAdd].filter((tag) => !existingTags.has(normalize(tag)));
    const nextTags = [...tags, ...newTags];
    if (nextTags.length > tags.length) updates.push({ productId, tags: nextTags });
  }

  for (let index = 0; index < updates.length; index += 5) {
    await Promise.all(updates.slice(index, index + 5).map(({ productId, tags }) =>
      delegate.update({ where: { id: productId }, data: { tags } })
    ));
  }
  return updates.length;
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
    const [sourceProducts, targetProducts] = await Promise.all([
      source.product.findMany({
        select: { id: true, name: true, images: true, thumbnailUrls: true, tags: true },
      }),
      target.product.findMany({
        where: { storeType: "SUPERMARKET" },
        select: { id: true, name: true, images: true, thumbnailUrls: true, tags: true },
      }),
    ]);
    const sourceReferences = getProductImageReferences(sourceProducts);
    const targetUrlReferences = getProductImageReferences(targetProducts);
    const allUrls = uniqueStrings([
      ...sourceReferences.keys(),
      ...targetUrlReferences.keys(),
      ...forcedImageUrls,
    ]);
    const { imageByUrl, failures, unsupportedUrls } = await downloadImagesLocally(allUrls);
    const failureReasons = new Map();
    for (const failure of failures) {
      failureReasons.set(failure.message, (failureReasons.get(failure.message) || 0) + 1);
    }
    const urlByHash = new Map(
      allUrls.map((url) => [createHash("sha256").update(url).digest("hex"), url])
    );
    const sourceProductsWithUnavailableImages = new Set();
    const targetProductsWithUnavailableImages = new Set();
    for (const failure of failures) {
      const url = urlByHash.get(failure.urlHash);
      for (const id of sourceReferences.get(url) || []) {
        sourceProductsWithUnavailableImages.add(id);
      }
      for (const id of targetUrlReferences.get(url) || []) {
        targetProductsWithUnavailableImages.add(id);
      }
    }
    for (const url of unsupportedUrls) {
      for (const id of sourceReferences.get(url) || []) {
        sourceProductsWithUnavailableImages.add(id);
      }
      for (const id of targetUrlReferences.get(url) || []) {
        targetProductsWithUnavailableImages.add(id);
      }
    }
    const unsupportedHosts = new Map();
    for (const url of unsupportedUrls) {
      let hostname = "invalid-url";
      try {
        hostname = new URL(url).hostname || hostname;
      } catch {
        // Keep malformed URL values out of the report.
      }
      unsupportedHosts.set(hostname, (unsupportedHosts.get(hostname) || 0) + 1);
    }
    const hashToSourceNames = new Map();
    const hashToSourceIds = new Map();
    const hashToUrls = new Map();
    const productHashesBySourceId = new Map();
    const productHashesByTargetId = new Map();
    const sourceProductsById = new Map(sourceProducts.map((product) => [product.id, product]));
    const displayNameByNormalizedName = new Map();
    for (const product of sourceProducts) {
      const normalizedName = normalize(product.name);
      if (!displayNameByNormalizedName.has(normalizedName)) {
        displayNameByNormalizedName.set(normalizedName, product.name);
      }
    }

    for (const [url, image] of imageByUrl) {
      const urls = hashToUrls.get(image.hash) || new Set();
      urls.add(url);
      hashToUrls.set(image.hash, urls);
      const sourceIds = sourceReferences.get(url) || [];
      for (const productId of sourceIds) {
        const product = sourceProductsById.get(productId);
        if (!product) continue;
        const names = hashToSourceNames.get(image.hash) || new Map();
        const sourceIdsForName = names.get(normalize(product.name)) || new Set();
        sourceIdsForName.add(productId);
        names.set(normalize(product.name), sourceIdsForName);
        hashToSourceNames.set(image.hash, names);
        const ids = hashToSourceIds.get(image.hash) || new Set();
        ids.add(productId);
        hashToSourceIds.set(image.hash, ids);
        const productHashes = productHashesBySourceId.get(productId) || new Set();
        productHashes.add(image.hash);
        productHashesBySourceId.set(productId, productHashes);
      }
      const targetIds = targetUrlReferences.get(url) || [];
      for (const productId of targetIds) {
        const productHashes = productHashesByTargetId.get(productId) || new Set();
        productHashes.add(image.hash);
        productHashesByTargetId.set(productId, productHashes);
      }
    }

    const verifiedHashGroups = await verifyHashGroupsByExactBytes(hashToUrls, imageByUrl);
    const duplicateHashes = new Set(
      [...hashToSourceNames]
        .filter(([, names]) => names.size > 1)
        .map(([hash]) => hash)
    );
    const duplicateHashesAboveThreshold = new Set(
      [...hashToSourceNames]
        .filter(([, names]) => names.size > maxImageProductUses)
        .map(([hash]) => hash)
    );
    const forcedHashes = new Set(
      forcedImageUrls
        .map((url) => imageByUrl.get(url)?.hash)
        .filter(Boolean)
    );
    const hashesToFlag = new Set([...duplicateHashesAboveThreshold, ...forcedHashes]);
    const flaggedSourceIds = new Set();
    const flaggedSourceNames = new Set();

    for (const [hash, ids] of hashToSourceIds) {
      if (!hashesToFlag.has(hash)) continue;
      for (const id of ids) flaggedSourceIds.add(id);
      for (const name of (hashToSourceNames.get(hash) || new Map()).keys()) {
        flaggedSourceNames.add(name);
      }
    }

    const targetProductsToDelete = targetProducts.filter((product) => {
      if (flaggedSourceNames.has(normalize(product.name))) return true;
      const hashes = productHashesByTargetId.get(product.id) || new Set();
      return [...hashes].some((hash) => hashesToFlag.has(hash));
    });
    const targetProductIdsToDelete = targetProductsToDelete.map((product) => product.id);
    const targetReferences = targetProductIdsToDelete.length > 0
      ? await getProductReferences(target, targetProductIdsToDelete)
      : {};
    const duplicateImageSamples = [...duplicateHashesAboveThreshold]
      .slice(0, 25)
      .map((hash) => ({
        fingerprint: hash.slice(0, 16),
        distinctProductNames: hashToSourceNames.get(hash).size,
        products: [...hashToSourceNames.get(hash).keys()]
          .slice(0, 10)
          .map((normalizedName) => displayNameByNormalizedName.get(normalizedName)),
        matchingTargetProducts: targetProducts.filter((product) =>
          (productHashesByTargetId.get(product.id) || new Set()).has(hash)
        ).length,
        bytes: verifiedHashGroups.get(hash).bytes,
      }));

    console.log(JSON.stringify({
      mode: applyChanges ? "apply" : "dry-run",
      allowIncompleteScan,
      sourceProductsScanned: sourceProducts.length,
      targetSupermarketProductsScanned: targetProducts.length,
      uniqueImageUrlsDownloaded: imageByUrl.size,
      cachedLocalImageDirectory: downloadDir,
      downloadFailures: failures.length,
      downloadFailureReasons: Object.fromEntries(failureReasons),
      unsupportedImageUrls: unsupportedUrls.length,
      unsupportedImageHosts: Object.fromEntries(unsupportedHosts),
      sourceProductsWithUnavailableImages: sourceProductsWithUnavailableImages.size,
      targetProductsWithUnavailableImages: targetProductsWithUnavailableImages.size,
      imageHashesVerifiedByteForByte: verifiedHashGroups.size,
      imagesReusedAcrossMoreThanOneDistinctSourceProduct: duplicateHashes.size,
      imagesReusedAcrossMoreThanConfiguredProducts: duplicateHashesAboveThreshold.size,
      maxAllowedDistinctProductsPerImage: maxImageProductUses,
      forcedImageUrlCount: forcedImageUrls.length,
      forcedImageHashesMatched: forcedHashes.size,
      sourceProductsToMarkWrongImage: flaggedSourceIds.size,
      sourceProductsToMarkImageError: sourceProductsWithUnavailableImages.size,
      targetSupermarketProductsToMarkImageError: targetProductsWithUnavailableImages.size,
      destinationSupermarketProductsToDelete: targetProductsToDelete.length,
      destinationProductReferences: targetReferences,
      duplicateImageSamples,
    }, null, 2));

    if (!applyChanges) {
      console.log("No database changes made. Re-run with --apply to mark source products and delete destination products.");
      return;
    }

    if ((failures.length > 0 || unsupportedUrls.length > 0) && !allowIncompleteScan) {
      throw new Error(
        `Apply stopped: ${failures.length} image downloads failed and ${unsupportedUrls.length} image URLs were not allowed. Use --allow-incomplete-scan only when partial results are acceptable.`
      );
    }

    const blockingReferences = Object.fromEntries(
      Object.entries(targetReferences).filter(
        ([name, count]) => name !== "productCategory" && count > 0
      )
    );
    if (Object.keys(blockingReferences).length > 0) {
      throw new Error(
        `Destination deletion stopped because products have non-category references: ${JSON.stringify(blockingReferences)}.`
      );
    }

    const sourceTagsByProductId = new Map();
    for (const productId of flaggedSourceIds) {
      sourceTagsByProductId.set(productId, new Set([wrongImageTag]));
    }
    for (const productId of sourceProductsWithUnavailableImages) {
      const tags = sourceTagsByProductId.get(productId) || new Set();
      tags.add(imageErrorTag);
      sourceTagsByProductId.set(productId, tags);
    }
    const sourceWrongImageTagsAdded = [...flaggedSourceIds].filter((productId) => {
      const tags = sourceProductsById.get(productId)?.tags || [];
      return !tags.some((tag) => normalize(tag) === wrongImageTag);
    }).length;
    const sourceImageErrorTagsAdded = [...sourceProductsWithUnavailableImages].filter((productId) => {
      const tags = sourceProductsById.get(productId)?.tags || [];
      return !tags.some((tag) => normalize(tag) === imageErrorTag);
    }).length;
    const targetProductsById = new Map(targetProducts.map((product) => [product.id, product]));
    const targetProductIdsToDeleteSet = new Set(targetProductIdsToDelete);
    const targetTagsByProductId = new Map(
      [...targetProductsWithUnavailableImages]
        .filter((productId) => !targetProductIdsToDeleteSet.has(productId))
        .map((productId) => [productId, new Set([imageErrorTag])])
    );
    const targetImageErrorTagsAdded = await appendTags(
      target.product,
      targetProductsById,
      targetTagsByProductId
    );
    await appendTags(source.product, sourceProductsById, sourceTagsByProductId);

    let deletion = { deletedProducts: 0, removedCategoryLinks: 0 };
    if (targetProductIdsToDelete.length > 0) {
      deletion = await target.$transaction(async (transaction) => {
        const currentProducts = await transaction.product.findMany({
          where: { id: { in: targetProductIdsToDelete }, storeType: "SUPERMARKET" },
          select: { id: true },
        });
        if (currentProducts.length !== targetProductIdsToDelete.length) {
          throw new Error("Destination duplicate-product set changed after the scan.");
        }
        const links = await transaction.productCategory.deleteMany({
          where: { productId: { in: targetProductIdsToDelete } },
        });
        const products = await transaction.product.deleteMany({
          where: { id: { in: targetProductIdsToDelete }, storeType: "SUPERMARKET" },
        });
        if (products.count !== targetProductIdsToDelete.length) {
          throw new Error(
            `Expected to delete ${targetProductIdsToDelete.length} products, deleted ${products.count}.`
          );
        }
        return { deletedProducts: products.count, removedCategoryLinks: links.count };
      });
    }

    console.log(JSON.stringify({
      result: "complete",
      markedSourceProductsWrongImage: sourceWrongImageTagsAdded,
      markedSourceProductsImageError: sourceImageErrorTagsAdded,
      markedTargetProductsImageError: targetImageErrorTagsAdded,
      destinationCleanup: deletion,
    }, null, 2));
  } finally {
    await Promise.all([source.$disconnect(), target.$disconnect()]);
    if (applyChanges && !keepDownloads) {
      await fs.promises.rm(downloadDir, { recursive: true, force: true });
    }
  }
}

main().catch((error) => {
  console.error("HCVP duplicate-image scan failed:", error.message);
  process.exitCode = 1;
});
