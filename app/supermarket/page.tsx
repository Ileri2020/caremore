import { GlobalSearch, Stocks } from "@/components/myComponents/subs";
import { ShoppingBasket } from "lucide-react";

export default function SupermarketPage() {
  return (
    <main className="w-full overflow-x-clip px-2 py-4 md:px-4">
      <div className="mx-auto w-full max-w-7xl">
        <section
          aria-labelledby="supermarket-title"
          className="mb-5 overflow-hidden rounded-3xl border border-accent/20 bg-gradient-to-br from-accent/15 via-background to-accent-yellow/10 p-5 shadow-sm sm:p-8"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-accent shadow-inner">
              <ShoppingBasket aria-hidden="true" className="h-6 w-6" />
            </div>
            <h1 id="supermarket-title" className="text-2xl font-black tracking-tight sm:text-4xl">
              Caremore Supermarket
            </h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">
              Shop everyday essentials alongside your pharmacy needs.
            </p>
            <div className="mt-5 w-full">
              <GlobalSearch
                placeholder="Search supermarket products..."
                storeType="SUPERMARKET"
              />
            </div>
          </div>
        </section>

        <section aria-label="Supermarket products">
          <Stocks storeType="SUPERMARKET" />
        </section>
      </div>
    </main>
  );
}
