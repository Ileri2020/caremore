"use client";
import Link from "next/link";
import Nav from "./nav";
import Sidenav from "./sidenav";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { Suspense } from "react";
import {
  AiOutlineHome,
  AiOutlineShop,
  AiOutlineMan,
  AiOutlineContacts,
} from "react-icons/ai";
import { Advert } from "@/components/myComponents/subs";
import { enableSupermarket, name } from "@/data/env";
import { AppLogo } from "@/components/myComponents/subs/AppLogo";
import { Cart } from "../myComponents/subs/cart";
import { GlobalSearch } from "../myComponents/subs/GlobalSearch";
import { NotificationBadge, NotificationBell } from "../myComponents/subs/NotificationUI";
import { useSession } from "next-auth/react";
import { useAppContext } from "@/hooks/useAppContext";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { initializeAffiliateTracking } from "@/lib/affiliate-tracking";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const Navbar = (): JSX.Element => {
  const { setUser, user } = useAppContext();
  const { data: session, status, update } = useSession();
  const pathname = usePathname();
  const inventoryMode = pathname.startsWith("/stock") || pathname.startsWith("/sales") || pathname.startsWith("/multisales") || pathname.startsWith("/count") || pathname.startsWith("/expenses");
  const isSupermarketPath = pathname === "/supermarket" || pathname.startsWith("/supermarket/");
  const showSearch = pathname === "/" || pathname === "/store" || pathname.startsWith("/store/") || (enableSupermarket && isSupermarketPath);
  const searchStoreType = enableSupermarket && isSupermarketPath ? "SUPERMARKET" : "PHARMACY";
  const accountImage = session?.user?.avatarUrl || session?.user?.image || user?.avatarUrl || user?.image;
  const showAccountAvatar = status === "authenticated" && user?.id !== "nil" && typeof accountImage === "string" && accountImage.trim().length > 0;
  const brandWord = name.split(" ")[0] || name;
  const brandLead = brandWord.slice(0, 4);
  const brandTail = brandWord.slice(4);

  useEffect(() => {
    if (status === "authenticated" && session?.user && user.email === "nil") {
      setUser({
        ...session.user,
        avatarUrl: session.user.avatarUrl || session.user.image,
      });
    }
    initializeAffiliateTracking();
  }, [status, session, user.email, setUser]);

  return (
    <div className="sticky top-0 z-30 w-[100vw] max-w-full overflow-x-clip flex flex-col m-0 py-0.5">
      <header className="w-[100%] py-1 bg-background sticky top-0 z-10 shadow-md shadow-accent/60">
        <div className="container mx-auto flex min-h-[68px] h-auto justify-between items-center overflow-visible">
          <div className="lg:hidden">
            <Sidenav />
          </div>
          <Link
            href={"/"}
            className="flex min-h-[43px] flex-1 items-center justify-center overflow-visible py-0.5 md:min-h-[50px] md:flex-none"
          >
            <AppLogo alt={name} animate="static" className="mx-1 my-0.5 h-14 w-14 shrink-0 overflow-visible" />
            <span className="font-roboto_mono text-3xl font-black tracking-tighter italic whitespace-nowrap md:text-2xl">
              <span className="text-accent">{brandLead}</span>
              {brandTail && <span className="text-accent">{brandTail}</span>}
            </span>
          </Link>

          {(!inventoryMode || showAccountAvatar) && <div className="flex items-center gap-2 lg:hidden">
            {!inventoryMode && <><Cart />{!showAccountAvatar && <NotificationBell />}</>}
            {showAccountAvatar && (
              <Link
                href="/account"
                aria-label="Go to your account"
                className="relative rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Avatar className="h-9 w-9 border border-accent/30">
                  <AvatarImage src={accountImage} alt={session?.user?.name || user?.name || "Your account"} />
                  <AvatarFallback>{(session?.user?.name || user?.name || "U").slice(0, 1)}</AvatarFallback>
                </Avatar>
                {!inventoryMode && <NotificationBadge />}
              </Link>
            )}
          </div>}

          {!inventoryMode && showSearch && <div className="hidden lg:block flex-1 max-w-md mx-4">
            <GlobalSearch
              placeholder={searchStoreType === "SUPERMARKET" ? "Search supermarket products..." : "Search medications..."}
              className="h-10"
              storeType={searchStoreType}
            />
          </div>}

          <div className="hidden lg:flex items-center gap-8">
            <Nav />
            {/*
                <Link to="/contact">
                  <Button className="">Hire me</Button>
                </Link>
              */}
            {!inventoryMode && <><Cart />{!showAccountAvatar && <NotificationBell />}</>}
            <ModeToggle />
            {showAccountAvatar && (
              <Link
                href="/account"
                aria-label="Go to your account"
                className="relative rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Avatar className="h-9 w-9 border border-accent/30">
                  <AvatarImage src={accountImage} alt={session?.user?.name || user?.name || "Your account"} />
                  <AvatarFallback>{(session?.user?.name || user?.name || "U").slice(0, 1)}</AvatarFallback>
                </Avatar>
                {!inventoryMode && <NotificationBadge />}
              </Link>
            )}
          </div>
        </div>

      </header>
    </div>
  );
};

export default Navbar;
