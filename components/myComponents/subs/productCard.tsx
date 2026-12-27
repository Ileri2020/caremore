"use client";

import { toggleWishlist } from "@/action/wishlist";
import { fetchGlobalWishlist, clearWishlistCache } from "@/lib/wishlist-store"; // ✅ ADDED

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getProductPrice, isProductInStock, formatPrice } from "@/lib/stock-pricing";
import Link from "next/link";
import * as React from "react";
import { MessageCircle, ShoppingCart, Heart, Edit3, Trash2, Eye, FileText, Link as LinkIcon, Check, X } from "lucide-react";
import { InlinePriceFeedback } from "@/components/myComponents/subs/priceFeedback";
import { useAppContext } from "@/hooks/useAppContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { toast } from "sonner";
import { appLogoUrl, pharmacyWhatsappNumber } from "@/data/env";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import ProductForm from "@/prisma/forms/ProductForm";
import axios from "axios";
import { AppLogoFallbackImage } from "./AppLogoFallbackImage";
import { getProductImageFallback, getProductImageSource } from "@/lib/product-image";

type ProductCardProps = Omit<
  React.HTMLAttributes<HTMLDivElement>,
  "onError"
> & {
  orientation?: "vertical" | "horizontal";
  onAddToCart?: (product: any) => void;
  onAddToWishlist?: (productId: string) => void;
  product: any;
  variant?: "compact" | "default";
  showDiscount?: boolean;
  cardClassName?: string;
  showAmbientGlow?: boolean;
  reviewActions?: {
    onAccept: () => void;
    onReject: () => void;
    disabled?: boolean;
  };
};

export function ProductCard({
  className,
  orientation = "vertical",
  onAddToCart,
  onAddToWishlist,
  product,
  variant = "default",
  showDiscount = false,
  cardClassName,
  showAmbientGlow = false,
  reviewActions,
  ...props
}: ProductCardProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [isAddingToCart, setIsAddingToCart] = React.useState(false);
  const [isInWishlist, setIsInWishlist] = React.useState(false);
  const currentPrice = getProductPrice(product);
  const hasBasePrice = Number.isFinite(currentPrice) && currentPrice > 0;

  React.useEffect(() => {
    if (product?.id) {
      // ✅ Fetch the user's whole wishlist array AT ONCE via singleton pattern
      fetchGlobalWishlist()
        .then((wishlist) => {
           setIsInWishlist(wishlist.includes(product.id));
        })
        .catch(() => { });
    }
  }, [product?.id]);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!hasBasePrice) {
      toast.error("This product cannot be purchased until a price is set.");
      return;
    }
    if (onAddToCart) {
      setIsAddingToCart(true);
      setTimeout(() => {
        onAddToCart({ ...product, price: currentPrice });
        setIsAddingToCart(false);
      }, 600);
    }
  };

  const handleAddToWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startState = isInWishlist;
    setIsInWishlist(!startState);
    try {
      await toggleWishlist(product.id);
      clearWishlistCache(); // clear cache so the new state reflects
      if (onAddToWishlist) {
        onAddToWishlist(product.id);
      }
    } catch (err) {
      setIsInWishlist(startState);
    }
  };

  const { user } = useAppContext();
  const isAffiliate = user?.isAffiliate || false;

  const handleCopyAffiliateLink = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Check affiliate status from session data in user context
    if (!user?.isAffiliate || !user?.affiliate) {
      toast.error("You must be an affiliate to generate affiliate links");
      return;
    }

    const baseUrl = process.env.NEXT_PUBLIC_ORIGIN_URL || window.location.origin;
    const affiliateLink = `${baseUrl}/product/${product.id}?affiliate=${user.affiliate.affiliateId}`;
    try {
      await navigator.clipboard.writeText(affiliateLink);
      toast.success("Affiliate link copied to clipboard!");
    } catch (err) {
      toast.error("Failed to copy link");
    }
  };

  /**
   * Safe Data Access
   */
  const inStock = typeof product.inStock === 'boolean' ? product.inStock : isProductInStock(product);
  const categoryName = product?.category?.name || product?.categoryName || "Pharmacy";
  const image = getProductImageSource(product, appLogoUrl);
  const imageFallback = getProductImageFallback(product, appLogoUrl);
  const hasProductImage = Boolean(product?.images?.length || product?.thumbnailUrls?.length);
  const regClass = product?.regulatoryClassification || "OTC";
  const isPrescription = regClass === "Prescription Medicine";
  const isControlled = regClass === "Controlled Medicine";

  const displayPrice = currentPrice;

  const whatsappNumber = pharmacyWhatsappNumber;
  const speakToRepUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`Hello, I'm interested in the controlled medicine: ${product.name}. Please guide me on how to proceed.`)}`;

  const hasDiscount = showDiscount && hasBasePrice && !isPrescription && (product.discount ?? 0) > 0;
  const discountPercent = hasDiscount ? product.discount : 0;
  const originalPrice = displayPrice;
  const discountedPrice = hasDiscount
    ? displayPrice * (1 - discountPercent / 100)
    : displayPrice;

  const isAdmin = useIsAdmin();
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false);
  const [isInfoDialogOpen, setIsInfoDialogOpen] = React.useState(false); // ✅ ADDED

  const handleDeleteProduct = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm(`Are you sure you want to delete ${product.name}?`)) {
      try {
        await axios.delete(`/api/dbhandler?model=product&id=${product.id}`);
        toast.success("Product deleted successfully");
        window.location.reload(); // Refresh to show changes
      } catch (err) {
        toast.error("Failed to delete product");
      }
    }
  };

  if (isControlled && !reviewActions) return null;

  return (
    <div className={cn("group relative", className)} {...props}>
      {/* ℹ️ Info / Description Action (Floating Right) */}
      <div className="absolute top-2 right-2 z-30 flex flex-col gap-2">
          <Sheet open={isInfoDialogOpen} onOpenChange={setIsInfoDialogOpen}>
            <SheetTrigger asChild>
              <Button
                size="icon"
                variant="secondary"
                className="h-8 w-8 text-primary rounded-full bg-background/90 backdrop-blur-sm shadow-md transition-all duration-300 hover:scale-110"
                onClick={(e) => {
                   e.preventDefault();
                   e.stopPropagation();
                   setIsInfoDialogOpen(true);
                }}
              >
                <Eye className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[400px] sm:w-[540px] overflow-y-auto z-[100]" onClick={(e) => e.stopPropagation()}>
              <SheetHeader>
                <SheetTitle className="text-xl">{product?.name || "Product Details"}</SheetTitle>
                <SheetDescription className="sr-only">Description for {product?.name}</SheetDescription>
              </SheetHeader>
              
              <div className="mt-8 text-base text-foreground prose dark:prose-invert max-w-none">
                 {product?.description ? (
                     <div dangerouslySetInnerHTML={{ __html: product.description }} />
                 ) : (
                     <div className="flex flex-col items-center justify-center py-10 text-muted-foreground">
                       <Eye className="h-12 w-12 mb-4 opacity-50" />
                       <p className="italic">No description available for this product.</p>
                     </div>
                 )}
              </div>

              {/* Price Feedback Form */}
              <div className="mt-8">
                <InlinePriceFeedback productId={product.id} productName={product.name} />
              </div>
            </SheetContent>
          </Sheet>
      </div>

      {/* Admin Actions (Floating Left) */}
      {isAdmin && (
        <div className="absolute top-2 left-2 flex gap-2 z-30">
          <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
            <DialogTrigger asChild>
              <Button
                size="icon"
                variant="secondary"
                className="h-8 w-8 rounded-full bg-background/80 backdrop-blur-sm shadow-sm"
                onClick={(e) => e.stopPropagation()}
              >
                <Edit3 className="h-4 w-4" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md overflow-y-auto max-h-[90vh]">
              <DialogHeader>
                <DialogTitle>Edit Product: {product.name}</DialogTitle>
              </DialogHeader>
              <ProductForm initialProduct={product} hideList={true} />
            </DialogContent>
          </Dialog>

          <Button
            size="icon"
            variant="destructive"
            className="h-8 w-8 rounded-full bg-destructive/80 backdrop-blur-sm shadow-sm"
            onClick={handleDeleteProduct}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}

      <Link href={`/products/${product.id}`}>
        <Card
          className={cn(
            `
              relative mx-auto w-full overflow-clip rounded-lg py-0 transition-all
              duration-200 ease-in-out shadow-md my-1 flex
            `,
            // horizontal on mobile, switches to vertical at md+
            orientation === "horizontal"
              ? "flex-row max-w-[560px] max-h-[min(50vh,360px)] md:flex-col md:max-w-[320px] md:max-h-[min(50vh,360px)]"
              : "flex-col max-w-[320px] max-h-[min(50vh,360px)]",
            isHovered && "ring-1 ring-primary/20",
            cardClassName
          )}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {showAmbientGlow && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -right-10 z-0 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
            />
          )}
          {/* Image */}
          <div
            className={cn(
              "relative aspect-[4/3] overflow-hidden rounded-t-lg flex justify-center items-center",
              showAmbientGlow ? "bg-white" : "bg-muted",
              // 40% on mobile (horizontal), full width on md+ (flips to vertical)
              orientation === "horizontal" ? "w-[40%] md:w-full" : "w-full"
            )}
          >
            <AppLogoFallbackImage
              alt={product?.name || "Product"}
              src={image}
              fallbackSrc={imageFallback}
              className={cn(
                "object-cover w-full h-full transition-transform duration-300 ease-in-out",
                isHovered ? "scale-105" : "scale-100"
              )}
            />
            {reviewActions && !hasProductImage && (
              <Badge className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-destructive/90 text-destructive-foreground">
                No product image
              </Badge>
            )}

            {/* Category badge moved to bottom-left */}
            <Badge
              className="absolute bottom-2 left-2 bg-background/80 backdrop-blur-sm z-10"
              variant="outline"
            >
              {categoryName}
            </Badge>

            {/* Regulatory Badge */}
            <div className="absolute bottom-2 right-12 z-10 flex flex-col gap-1 items-end">
              {isPrescription && (
                <Badge className="bg-destructive/90 text-[10px] px-1.5 py-0" variant="default">
                  <FileText className="h-3 w-3 mr-1" /> Rx Required
                </Badge>
              )}
              {isControlled && (
                <Badge className="bg-accent/90 text-[10px] px-1.5 py-0" variant="default">
                  Controlled
                </Badge>
              )}
            </div>

            {/* Discount badge */}
            {hasDiscount && (
              <Badge
                className="absolute top-12 right-2 bg-destructive text-destructive-foreground z-20"
              >
                {discountPercent}% OFF
              </Badge>
            )}

            {/* Wishlist */}
            <Button
              className={cn(
                `
                  absolute right-2 bottom-2 z-10 rounded-full bg-background/80
                  backdrop-blur-sm transition-opacity duration-300
                `
              )}
              onClick={handleAddToWishlist}
              size="icon"
              type="button"
              variant="outline"
            >
              <Heart
                className={cn(
                  "h-4 w-4",
                  isInWishlist
                    ? "fill-destructive text-destructive"
                    : "text-muted-foreground"
                )}
              />
            </Button>
          </div>

          <div className={cn("relative z-10 w-full flex-1", showAmbientGlow && "bg-transparent")}>
            <CardContent className="p-4 pt-2">
              <h3 className="line-clamp-2 text-base font-semibold group-hover:text-primary">
                {product?.name || "Product Name"}
              </h3>

              {variant === "default" && (
                <>
                  <div className="mt-1.5 truncate text-sm text-muted-foreground">{categoryName}</div>

                  <div className="mt-2 flex items-center flex-wrap gap-1.5">
                    <span className="font-medium text-foreground">
                      {hasBasePrice ? `₦${formatPrice(discountedPrice)}` : "Price pending"}
                    </span>
                    {hasDiscount && (
                      <span className="text-sm text-muted-foreground line-through">
                        ₦{formatPrice(originalPrice)}
                      </span>
                    )}
                  </div>
                </>
              )}
            </CardContent>

            {variant === "default" && (
              <CardFooter className="p-4 pt-0">
                {reviewActions ? (
                  <div className="flex w-full gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`Accept image for ${product.name}`}
                      title="Correct image"
                      disabled={reviewActions.disabled}
                      className="flex-1 border-accent text-accent hover:bg-accent hover:text-accent-foreground"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        reviewActions.onAccept();
                      }}
                    >
                      <Check className="h-5 w-5" />
                      <span className="sr-only">Accept image</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={`Reject image for ${product.name}`}
                      title="Wrong image"
                      disabled={reviewActions.disabled}
                      className="flex-1 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        reviewActions.onReject();
                      }}
                    >
                      <X className="h-5 w-5" />
                      <span className="sr-only">Reject image</span>
                    </Button>
                  </div>
                ) : isAffiliate ? (
                  <div className="w-full flex gap-2">
                    <Button
                      className="flex-1 gap-2 transition-all"
                      disabled={isAddingToCart || (!isControlled && (!onAddToCart || !hasBasePrice))}
                      onClick={(e) => {
                        if (isControlled) {
                          e.preventDefault();
                          e.stopPropagation();
                          window.open(speakToRepUrl, "_blank");
                        } else {
                          handleAddToCart(e);
                        }
                      }}
                    >
                      {isControlled ? (
                        <>
                          <MessageCircle className="h-4 w-4" />
                          Speak to Rep
                        </>
                      ) : (
                        <>
                          {isAddingToCart ? (
                            <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                          ) : (
                            <ShoppingCart className="h-4 w-4" />
                          )}
                          {hasBasePrice ? "Add to Cart" : "Price pending"}
                        </>
                      )}
                    </Button>
                    <Button
                      variant="outline"
                      className="gap-2"
                      onClick={handleCopyAffiliateLink}
                      title="Copy affiliate link"
                    >
                      <LinkIcon className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <Button
                    className={cn(
                      "w-full gap-2 transition-all",
                      isAddingToCart && "opacity-70",
                      isControlled && "bg-accent hover:bg-accent/90"
                    )}
                    disabled={isAddingToCart || (!isControlled && (!onAddToCart || !hasBasePrice))}
                    onClick={(e) => {
                      if (isControlled) {
                        e.preventDefault();
                        e.stopPropagation();
                        window.open(speakToRepUrl, "_blank");
                      } else {
                        handleAddToCart(e);
                      }
                    }}
                  >
                    {isControlled ? (
                      <>
                        <MessageCircle className="h-4 w-4" />
                        Speak to Rep
                      </>
                    ) : (
                      <>
                        {isAddingToCart ? (
                          <div className="h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                        ) : (
                          <ShoppingCart className="h-4 w-4" />
                        )}
                        {hasBasePrice ? "Add to Cart" : "Price pending"}
                      </>
                    )}
                  </Button>
                )}
              </CardFooter>
            )}

            {variant === "compact" && (
              <CardFooter className="p-4 pt-0">
                <div className="flex w-full items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-foreground">
                      {hasBasePrice ? `₦${formatPrice(discountedPrice)}` : "Price pending"}
                    </span>
                    {hasDiscount && (
                      <span className="text-sm text-muted-foreground line-through">
                        ₦{formatPrice(originalPrice)}
                      </span>
                    )}
                  </div>
                  <Button
                    className="h-8 w-8 rounded-full"
                    disabled={isAddingToCart || (!isControlled && (!onAddToCart || !hasBasePrice))}
                    title={!isControlled && !hasBasePrice ? "Price pending" : "Add to cart"}
                    onClick={(e) => {
                      if (isControlled) {
                        e.preventDefault();
                        e.stopPropagation();
                        window.open(speakToRepUrl, "_blank");
                      } else {
                        handleAddToCart(e);
                      }
                    }}
                    size="icon"
                    variant="ghost"
                  >
                    {isControlled ? <MessageCircle className="h-4 w-4 text-accent" /> : <ShoppingCart className="h-4 w-4" />}
                  </Button>
                </div>
              </CardFooter>
            )}

            {!inStock && (
              <div className="absolute inset-0 flex items-center justify-center bg-background/80 backdrop-blur-sm">
                <Badge className="px-3 py-1 text-sm" variant="destructive">
                  Out of Stock
                </Badge>
              </div>
            )}
          </div>
        </Card>
      </Link>
    </div>
  );
}
