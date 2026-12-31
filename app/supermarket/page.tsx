import { GlobalSearch, Stocks } from "@/components/myComponents/subs";
import { redirect } from "next/navigation";
import { enableSupermarket, supermarketName } from "@/data/env";

const SHOW_PRODUCTS_WITHOUT_IMAGES = true;
const SHOW_PRODUCTS_WITHOUT_PRICE = true;

export default function SupermarketPage() {
  if (!enableSupermarket) redirect("/store");

  return (
    <main className="w-full overflow-x-clip px-2 py-4 md:px-4">
      <div className="mx-auto w-full max-w-7xl">
        <section
          aria-labelledby="supermarket-title"
          className="mb-2 overflow-hidden rounded-3xl border border-accent/20 bg-gradient-to-br from-accent/15 via-background to-accent-yellow/10 p-3 shadow-sm sm:p-2"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            {/* <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent shadow-inner">
              <ShoppingBasket aria-hidden="true" className="h-6 w-6" />
            </div> */}
            <h1 id="supermarket-title" className="text-lg font-black tracking-tight md:text-xl">
              {supermarketName}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              Shop everyday essentials alongside your pharmacy needs.
            </p>
            <div className="mt-2 w-full">
              <GlobalSearch
                placeholder="Search supermarket products..."
                storeType="SUPERMARKET"
              />
            </div>
          </div>
        </section>

        <section aria-label="Supermarket products">
          <Stocks
            storeType="SUPERMARKET"
            showProductsWithoutImages={SHOW_PRODUCTS_WITHOUT_IMAGES}
            showProductsWithoutPrice={SHOW_PRODUCTS_WITHOUT_PRICE}
          />
        </section>
      </div>
    </main>
  );
}
