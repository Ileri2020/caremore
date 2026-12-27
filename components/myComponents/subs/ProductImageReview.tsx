"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ProductCard } from "@/components/myComponents/subs/productCard";
import { Button } from "@/components/ui/button";
import { supermarketName } from "@/data/env";
import { Loader2, RefreshCw } from "lucide-react";

const BATCH_SIZE = 10;

type ReviewProduct = {
  id: string;
  name: string;
  price: number;
  images: string[];
  thumbnailUrls: string[];
  category?: { name?: string | null } | null;
  [key: string]: unknown;
};

type ReviewDecision = {
  productId: string;
  status: "ACCEPTED" | "REJECTED";
};

type ProductPageResponse = {
  products: ReviewProduct[];
  nextCursor: string | null;
};

export default function ProductImageReview() {
  const [products, setProducts] = useState<ReviewProduct[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [pendingCount, setPendingCount] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const sentinelRef = useRef<HTMLDivElement>(null);
  const fetchingRef = useRef(false);
  const savingRef = useRef(false);
  const pendingRef = useRef<ReviewDecision[]>([]);

  const loadPage = useCallback(async (pageCursor: string | null) => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    setLoadError("");
    if (pageCursor) setLoadingMore(true);
    else setInitialLoading(true);

    try {
      const url = pageCursor
        ? `/api/admin/product-image-reviews?cursor=${encodeURIComponent(pageCursor)}`
        : "/api/admin/product-image-reviews";
      const response = await fetch(url);
      const result = await response.json() as ProductPageResponse & { error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to load image review products.");

      setProducts((current) => {
        const existingIds = new Set(current.map((product) => product.id));
        return [...current, ...result.products.filter((product) => !existingIds.has(product.id))];
      });
      setCursor(result.nextCursor);
      setHasMore(Boolean(result.nextCursor));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Unable to load image review products.");
    } finally {
      fetchingRef.current = false;
      setInitialLoading(false);
      setLoadingMore(false);
      setInitialLoaded(true);
    }
  }, []);

  const flushPending = useCallback(async (batch = pendingRef.current) => {
    if (savingRef.current || batch.length === 0) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");

    try {
      const response = await fetch("/api/admin/product-image-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviews: batch }),
      });
      const result = await response.json() as { saved?: number; alreadyReviewed?: number; error?: string };
      if (!response.ok) throw new Error(result.error || "Unable to save these image reviews.");

      const batchIds = new Set(batch.map((decision) => decision.productId));
      pendingRef.current = pendingRef.current.filter((decision) => !batchIds.has(decision.productId));
      setPendingCount(pendingRef.current.length);
      setSavedCount((count) => count + batch.length);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save these image reviews.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    void loadPage(null);
  }, [loadPage]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !initialLoaded || initialLoading || loadingMore || !hasMore || loadError) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !fetchingRef.current) {
        void loadPage(cursor);
      }
    }, { rootMargin: "700px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [cursor, hasMore, initialLoaded, initialLoading, loadError, loadPage, loadingMore]);

  useEffect(() => {
    if (initialLoaded && !hasMore && pendingCount > 0 && !saving && !saveError) {
      void flushPending();
    }
  }, [flushPending, hasMore, initialLoaded, pendingCount, saveError, saving]);

  const markProduct = (productId: string, status: ReviewDecision["status"]) => {
    if (savingRef.current || (pendingRef.current.length >= BATCH_SIZE && saveError)) return;

    setProducts((current) => current.filter((product) => product.id !== productId));
    const nextBatch = [...pendingRef.current, { productId, status }];
    pendingRef.current = nextBatch;
    setPendingCount(nextBatch.length);

    if (nextBatch.length >= BATCH_SIZE) {
      void flushPending(nextBatch.slice(0, BATCH_SIZE));
    }
  };

  const retryLoading = () => {
    void loadPage(cursor);
  };

  return (
    <main className="w-full overflow-x-clip px-2 py-4 md:px-4">
      <div className="mx-auto w-full max-w-7xl">
        <section
          aria-labelledby="image-review-title"
          className="mb-2 overflow-hidden rounded-3xl border border-accent/20 bg-gradient-to-br from-accent/15 via-background to-accent-yellow/10 p-4 shadow-sm sm:p-6"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <h1 id="image-review-title" className="text-lg font-black tracking-tight md:text-xl">
              {supermarketName} image review
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              Accept the correct product image or reject an incorrect one. Decisions are saved automatically in batches of 10.
            </p>
            <p aria-live="polite" className="mt-3 text-sm font-semibold text-accent">
              {savedCount} reviewed and saved{pendingCount > 0 ? ` · ${pendingCount} waiting to save` : ""}
            </p>
          </div>
        </section>

        {saveError && (
          <div role="alert" className="my-4 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
            <span className="text-destructive">{saveError}</span>
            <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => void flushPending()}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
              Retry save
            </Button>
          </div>
        )}

        {initialLoading && products.length === 0 ? (
          <div className="flex justify-center py-16" role="status" aria-label="Loading image review products">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
          </div>
        ) : loadError && products.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center" role="alert">
            <p className="text-destructive">{loadError}</p>
            <Button type="button" variant="outline" onClick={retryLoading}>Retry loading products</Button>
          </div>
        ) : (
          <>
            {loadError && products.length > 0 && (
              <div role="alert" className="my-4 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                <span className="text-destructive">{loadError}</span>
                <Button type="button" size="sm" variant="outline" onClick={retryLoading}>Retry loading more</Button>
              </div>
            )}
            {products.length > 0 ? (
              <section aria-label="Products to review" className="grid grid-cols-2 gap-3 px-2 py-6 sm:gap-6 sm:px-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    className="w-full group"
                    orientation="vertical"
                    product={{
                      ...product,
                      inStock: true,
                      originalPrice: Number(product.price) * 1.2,
                      rating: 5,
                      categoryName: product.category?.name || "Supermarket",
                    }}
                    reviewActions={{
                      disabled: saving || (pendingCount >= BATCH_SIZE && Boolean(saveError)),
                      onAccept: () => markProduct(product.id, "ACCEPTED"),
                      onReject: () => markProduct(product.id, "REJECTED"),
                    }}
                  />
                ))}
              </section>
            ) : initialLoaded && !hasMore ? (
              <div className="py-16 text-center">
                <h2 className="text-xl font-semibold text-accent">All supermarket products have been reviewed.</h2>
              </div>
            ) : null}
          </>
        )}

        <div ref={sentinelRef} aria-hidden="true" className="h-1 w-full" />
        {loadingMore && (
          <div className="flex justify-center py-8" role="status" aria-label="Loading more products">
            <Loader2 className="h-7 w-7 animate-spin text-accent" />
          </div>
        )}
        {initialLoaded && !hasMore && products.length > 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">You have reached the end of the review queue.</p>
        )}
      </div>
    </main>
  );
}
