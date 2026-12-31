"use client";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Phone, MessageCircle, Clock, ShieldCheck, HeartPulse, Camera, ArrowRight, Truck } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { enableSupermarket, name, pharmacyPhoneNumbers } from "@/data/env";
import { AppLogo } from "./AppLogo";
import { CompactHeaderSearch } from "./CompactHeaderSearch";
import landingimg from '@/public/pharmacist.png'
import { RiseAndFadeText } from "./textctrl";
import { GlobalSearch, SpecialOrderForm } from "./index";
import { SnapPrescription } from "./SnapPrescription";
import { FlaskConical } from "lucide-react";
import { useAppContext } from "@/hooks/useAppContext";
import ContactPouch from "./ContactPouch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const Hero = () => {
  const { user } = useAppContext();
  const thingsToDo = [
    "Order authentic medications online",
    "Consult with expert pharmacists",
    "Track your medical supplies delivery",
    "Read the latest clinical insights",
    "Manage your prescriptions easily",
    "PCN-registered pharmacy care",
    "Open Mon–Sat 8am–10pm · Sun 2pm–9pm",
    "Verified Medical Research & News"
  ];

  return (
    <div className="relative bg-background">
      {/* Background Decor */}
      <div className="absolute inset-0 bg-grid-black/[0.02] bg-[length:20px_20px]" />
      <div className="absolute top-0 right-0 -tr-y-1/2 w-1/3 h-1/2 bg-primary/5 blur-3xl rounded-full" />
      
      <div className="relative z-10 container mx-auto max-w-7xl px-4 py-8 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          
          {/* Left Column: Text & Search */}
          <div className="flex flex-col space-y-8 animate-in fade-in slide-in-from-left duration-700">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                <ShieldCheck className="w-4 h-4" />
                PCN Registered Pharmacy
              </div>
              
              <RiseAndFadeText 
                texts={thingsToDo}
                className="text-xl md:text-2xl font-bold text-accent italic h-8 overflow-hidden" 
              />

              <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-foreground leading-[1.1]">
                With a click, get your <br />
                <span className="text-accent text-5xl md:text-6xl font-black underline decoration-accent/30">Premium Medical Supplies</span>
              </h1>
              
              <p className="text-lg text-muted-foreground max-w-xl">
                Order authentic medications, pharmaceutical products, and medical equipment at the lowest prices, delivered to your doorstep.
              </p>
            </div>

            {/* Instant Search Bar (OneHealth Replication) */}
            <div className="relative w-full max-w-lg">
                <GlobalSearch 
                  placeholder="Search for medications, brands or ingredients..." 
                  className="h-14"
                />
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap gap-4">
              <Link href="/store">
                <Button size="lg" className="h-14 px-8 rounded-xl text-lg bg-accent hover:bg-accent/90">
                  Shop All Meds
                </Button>
              </Link>

              <SnapPrescription>
                <Button size="lg" variant="outline" className="h-14 px-8 rounded-xl text-lg gap-2 border-2 border-accent text-accent hover:bg-accent hover:text-white transition-all">
                  <Camera className="w-5 h-5" />
                  Snap or List Prescription
                </Button>
              </SnapPrescription>
              {user?.email !== "nil" ? (
                <Link href="/contact">
                  <Button size="lg" variant="outline" className="h-14 px-8 rounded-xl text-lg gap-2 border-2">
                    <MessageCircle className="w-5 h-5 text-primary" />
                    Speak to the Pharmacist
                  </Button>
                </Link>
              ) : (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="lg" variant="outline" className="h-14 px-8 rounded-xl text-lg gap-2 border-2">
                      <MessageCircle className="w-5 h-5 text-primary" />
                      Speak to the Pharmacist
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                      <DialogTitle className="text-2xl font-bold">Login Required</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                       <MessageCircle className="h-16 w-16 text-primary mb-4 opacity-50" />
                       <p className="text-muted-foreground mb-6">You need to log in to chat directly with our expert pharmacists.</p>
                       <Link href="/account" className="w-full">
                         <Button size="lg" className="rounded-xl w-full text-lg h-14">Sign In to Continue</Button>
                       </Link>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
              <SpecialOrderForm>
                <Button size="lg" variant="secondary" className="h-14 px-8 rounded-xl text-lg gap-2 bg-amber-500/10 text-amber-600 hover:bg-amber-500 hover:text-white border-2 border-amber-500/20 group transition-all">
                  <FlaskConical className="w-5 h-5 group-hover:animate-bounce" />
                  Order Scarce / Special Meds
                </Button>
              </SpecialOrderForm>
            </div>

            {/* Value Badges */}
            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="w-5 h-5 text-primary" />
                <span>Doorstep Delivery (1-4 hrs)</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <HeartPulse className="w-5 h-5 text-primary" />
                <Link href="/contact" className="hover:text-primary transition-colors">Talk to a Pharmacist</Link>
              </div>
            </div>
          </div>

          {/* Right Column: Visuals */}
          <div className="relative hidden lg:block animate-in fade-in slide-in-from-right duration-700">
            <div className="relative aspect-square w-full max-w-lg mx-auto overflow-hidden rounded-3xl border-8 border-background shadow-2xl rotate-2 hover:rotate-0 transition-transform duration-500">
               <img
                src={landingimg.src}
                alt="Expert Pharmacist"
                className="w-full h-full object-cover scale-110 hover:scale-100 transition-transform duration-700"
              />
            </div>
            
            {/* Float Cards */}
            <div className="absolute -bottom-6 -left-6 bg-card p-4 rounded-2xl shadow-xl border animate-bounce-slow">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Quality Guaranteed</div>
                  <div className="text-sm font-bold">100% Authentic</div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Quick Action Floating Widget */}
      <div className="fixed left-6 bottom-24 z-50 flex flex-col gap-2">
        <a href={`tel:${pharmacyPhoneNumbers[0].tel}`} className="bg-primary text-white p-3 rounded-full shadow-2xl hover:scale-110 transition-transform flex items-center gap-2 group">
          <Phone className="w-6 h-6" />
          <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 font-medium whitespace-nowrap">Call to Order</span>
        </a>
      </div>

    </div>
  );
};

const ROTATING_NEEDS = [
  "Everyday wellness",
  "Home health",
  "Personal care",
  "First aid",
] as const;

type HeroIntroPhase =
  | "fade-in-center"
  | "slide-left"
  | "brand-display"
  | "fade-out-brand"
  | "welcome-pulse"
  | "welcome-lit"
  | "welcome-slide-out";

const HERO_PHASE_DURATIONS_MS: Record<HeroIntroPhase, number> = {
  "fade-in-center": 2600,
  "slide-left": 2000,
  "brand-display": 2400,
  "fade-out-brand": 2200,
  "welcome-pulse": 4000,
  "welcome-lit": 1950,
  "welcome-slide-out": 2200,
};

const heroIntroContainerVariants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.24,
      staggerChildren: 0.2,
    },
  },
};

const heroIntroItemVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.7, ease: "easeOut" },
  },
};

const NEXT_HERO_PHASE: Record<HeroIntroPhase, HeroIntroPhase> = {
  "fade-in-center": "slide-left",
  "slide-left": "brand-display",
  "brand-display": "fade-out-brand",
  "fade-out-brand": "welcome-pulse",
  "welcome-pulse": "welcome-lit",
  "welcome-lit": "welcome-slide-out",
  "welcome-slide-out": "fade-in-center",
};

export const HeroBannerSection = () => {
  const brandWord = name.split(" ")[0] || name;
  const brandLead = brandWord.slice(0, 4);
  const brandTail = brandWord.slice(4);
  const [activeNeedIndex, setActiveNeedIndex] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [heroPhase, setHeroPhase] = useState<HeroIntroPhase>("fade-in-center");
  const [heroCycle, setHeroCycle] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    let intervalId: ReturnType<typeof setInterval> | null = mediaQuery.matches
      ? null
      : setInterval(() => {
          setActiveNeedIndex((prev) => (prev + 1) % ROTATING_NEEDS.length);
        }, 6400);

    const handleMotionChange = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
      if (e.matches && intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      } else if (!e.matches && !intervalId) {
        intervalId = setInterval(() => {
          setActiveNeedIndex((prev) => (prev + 1) % ROTATING_NEEDS.length);
        }, 6400);
      }
    };

    mediaQuery.addEventListener("change", handleMotionChange);
    return () => {
      if (intervalId) clearInterval(intervalId);
      mediaQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timeoutId = setTimeout(() => {
      setHeroPhase((prev) => {
        const next = NEXT_HERO_PHASE[prev];
        if (next === "fade-in-center") {
          setHeroCycle((cycle) => cycle + 1);
        }
        return next;
      });
    }, HERO_PHASE_DURATIONS_MS[heroPhase]);

    return () => clearTimeout(timeoutId);
  }, [heroPhase, prefersReducedMotion]);

  const effectivePhase: HeroIntroPhase = prefersReducedMotion ? "slide-left" : heroPhase;
  const isBrandVisible =
    effectivePhase === "fade-in-center" ||
    effectivePhase === "slide-left" ||
    effectivePhase === "brand-display" ||
    effectivePhase === "fade-out-brand" ||
    effectivePhase === "welcome-pulse" ||
    effectivePhase === "welcome-lit" ||
    effectivePhase === "welcome-slide-out";
  const isLogoCentered = effectivePhase === "fade-in-center";
  const isLogoExiting = effectivePhase === "welcome-slide-out";
  const isWelcomePhase =
    effectivePhase === "fade-out-brand" ||
    effectivePhase === "welcome-pulse" ||
    effectivePhase === "welcome-lit" ||
    effectivePhase === "welcome-slide-out";
  const isWordmarkVisible =
    prefersReducedMotion ||
    effectivePhase === "brand-display" ||
    effectivePhase === "fade-out-brand" ||
    effectivePhase === "welcome-pulse" ||
    effectivePhase === "welcome-lit" ||
    effectivePhase === "welcome-slide-out";
  const isWelcomeExiting = effectivePhase === "welcome-slide-out";

  return (
    <section aria-label="Featured pharmacy hero and pharmacist support" className="hero-section mx-auto flex w-full items-center justify-center bg-background text-foreground">
      {/* Full-width, text-led deep forest-green banner */}
      <div className="relative w-full overflow-clip rounded-sm bg-gradient-to-br from-transparent via-accent/20 to-accent/50">
        {/* Quiet subtle tonal glow layers for depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/20 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl animate-pulse [animation-duration:16s] motion-reduce:animate-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-gradient-to-br from-accent-secondary/5 via-accent-secondary/30 to-accent-secondary/50 dark:to-accent-secondary blur-3xl"
        />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-8 sm:gap-6 sm:py-12 md:px-6 md:py-14">
          <div className="grid w-full gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:items-center lg:gap-10">
          <motion.div
            initial={prefersReducedMotion ? false : "hidden"}
            animate="visible"
            variants={heroIntroContainerVariants}
            className="flex max-w-2xl flex-col gap-4 sm:gap-6"
          >
            <motion.div
              variants={heroIntroItemVariants}
              className="flex flex-wrap items-center gap-x-3 gap-y-2"
            >
              <Badge
                variant="outline"
                className="gap-1.5 border-accent/25 bg-background px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-foreground shadow-sm"
              >
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5 text-accent-green" />
                PCN registered pharmacy
              </Badge>
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Your health, our commitment
              </span>
            </motion.div>

            <CompactHeaderSearch className="max-w-2xl" />

            <div className="relative my-2 flex w-full items-center overflow-visible py-2 sm:my-3">
              {/* Invisible spacer preserves exact stage height with zero layout shift */}
              <div
                aria-hidden="true"
                className="invisible flex items-center gap-2 sm:gap-3 pointer-events-none select-none"
              >
                <div className="h-[120px] w-[120px] shrink-0 sm:h-20 sm:w-20 md:h-24 md:w-24 lg:h-36 lg:w-36" />
                <div className="min-w-0">
                  <p className="font-roboto_mono font-bold tracking-tighter whitespace-nowrap text-3xl sm:text-5xl md:text-5xl">
                    {brandWord}
                  </p>
                  <p className="font-roboto_mono font-semibold tracking-tighter whitespace-nowrap text-3xl sm:text-5xl md:text-5xl">
                    Pharmacy
                  </p>
                </div>
              </div>

              {/* Animated logo: fades into center, then slides left */}
              <motion.div
                key={`hero-logo-${heroCycle}`}
                aria-hidden={!isBrandVisible}
                initial={
                  prefersReducedMotion
                    ? { left: "8px", x: "0%", y: "-50%", opacity: 1, scale: 1 }
                    : { left: "50%", x: "-50%", y: "-50%", opacity: 0, scale: 0.92 }
                }
                animate={{
                  left: isLogoCentered ? "50%" : "8px",
                  x: isLogoCentered ? "-50%" : isLogoExiting ? "-150%" : "0%",
                  y: "-50%",
                  opacity: isLogoExiting ? 0 : isBrandVisible ? 1 : 0,
                  scale:
                    effectivePhase === "fade-out-brand"
                      ? 0.96
                      : isBrandVisible
                        ? 1
                        : 0.92,
                }}
                transition={
                  effectivePhase === "fade-in-center"
                    ? { duration: 2.4, ease: "easeOut" }
                    : effectivePhase === "slide-left"
                      ? { duration: 2.0, ease: [0.22, 1, 0.36, 1] }
                      : isLogoExiting
                        ? {
                            x: { duration: 0.9, delay: 1.0, ease: [0.4, 0, 1, 1] },
                            opacity: { duration: 0.85, delay: 1.0, ease: "easeOut" },
                          }
                        : { duration: 1.4, ease: "easeInOut" }
                }
                className="absolute top-1/2 z-10 flex h-[120px] w-[120px] shrink-0 items-center justify-center sm:h-20 sm:w-20 md:h-24 md:w-24 lg:h-36 lg:w-36"
              >
                <AppLogo
                  animate={prefersReducedMotion ? "static" : "pulse"}
                  alt=""
                  className="h-full w-full overflow-visible"
                />
              </motion.div>

              {/* Caremore stays in place and moves into the welcome layout. */}
              {isWordmarkVisible && (
                <motion.div
                  initial={false}
                  animate={{
                    x: isWelcomeExiting ? "-100%" : 0,
                    y: "-50%",
                    opacity: isWelcomeExiting ? 0 : 1,
                  }}
                  transition={{
                    x: isWelcomeExiting
                      ? { duration: 0.9, delay: 1.0, ease: [0.4, 0, 1, 1] }
                      : { duration: 0 },
                    opacity: isWelcomeExiting
                      ? { duration: 0.85, delay: 1.0, ease: "easeOut" }
                      : { duration: 0 },
                    y: { duration: 0 },
                  }}
                  className="absolute left-0 top-1/2 h-[120px] w-full min-w-0 pl-[128px] sm:h-20 sm:pl-[92px] md:h-24 md:pl-[108px] lg:h-36 lg:pl-[160px]"
                >
                  <motion.div className="flex h-full min-w-0 flex-col items-start justify-center">
                    <motion.div className="flex flex-col items-start sm:flex-row sm:items-baseline">
                      <motion.span
                        aria-hidden={!isWelcomePhase}
                        initial={false}
                        animate={{
                          opacity: isWelcomePhase ? 1 : 0,
                          width: isWelcomePhase ? "10ch" : 0,
                          marginRight: isWelcomePhase ? "0.4em" : 0,
                          x: isWelcomePhase ? 0 : -8,
                        }}
                        transition={{
                          opacity: { duration: 1.1, delay: isWelcomePhase ? 0.25 : 0 },
                          width: { duration: 3.2, ease: [0.55, 0, 0.45, 1] },
                          marginRight: { duration: 3.2, ease: [0.55, 0, 0.45, 1] },
                          x: { duration: 3.2, ease: [0.55, 0, 0.45, 1] },
                        }}
                        className="inline-block shrink-0 overflow-hidden whitespace-nowrap font-roboto_mono text-2xl font-extrabold tracking-tight sm:text-4xl md:text-4xl"
                      >
                        Welcome to
                      </motion.span>
                      <motion.span
                        layout="position"
                        transition={{
                          layout: { duration: 1.6, ease: [0.22, 1, 0.36, 1] },
                        }}
                        className="hero-brand-underline inline-flex shrink-0 whitespace-nowrap font-roboto_mono text-4xl font-bold tracking-tighter text-shadow-md text-shadow-white/40 dark:text-shadow-black/40 sm:text-5xl sm:text-shadow-xl md:text-5xl md:text-shadow-2xl"
                      >
                        <motion.span
                          animate={{ scale: isWelcomePhase ? 1.22 : 1 }}
                          style={{ transformOrigin: "left center" }}
                          transition={{ duration: 1.4, ease: "easeOut" }}
                          className="relative z-10 inline-flex origin-left"
                        >
                          <span className="text-accent">{brandLead}</span>
                          {brandTail && <span className="text-accent">{brandTail}</span>}
                        </motion.span>
                      </motion.span>
                    </motion.div>
                    <motion.span
                      aria-hidden={!isWordmarkVisible}
                      animate={{ scale: isWelcomePhase ? 1.22 : 1 }}
                      transition={{ duration: 1.4, ease: "easeOut" }}
                      style={{ transformOrigin: "left center" }}
                      className="font-roboto_mono font-semibold tracking-tighter whitespace-nowrap text-4xl sm:text-5xl md:text-5xl"
                    >
                      <span className="text-accent-tertiary inline-block skew-x-12">Pharmacy</span>
                    </motion.span>
                  </motion.div>
                </motion.div>
              )}
            </div>

            <motion.h1
              variants={heroIntroItemVariants}
              className="text-shadow-md text-shadow-foreground/25 sm:text-shadow-xl md:text-shadow-2xl text-2xl font-extrabold leading-tight tracking-tight text-foreground sm:text-4xl md:text-5xl"
            >
              <span className="block">Better health starts with</span>
              <span className="block text-accent">the right essentials.</span>
            </motion.h1>

            <motion.p
              variants={heroIntroItemVariants}
              className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base md:text-lg"
            >
              Find trusted pharmacy, wellness and everyday care products—all in one place.
            </motion.p>

            {/* Rotating customer needs line */}
            <motion.div
              variants={heroIntroItemVariants}
              className="flex items-center gap-2 text-xs sm:text-sm"
            >
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-accent-yellow" />
              <span>Serving</span>
              <span
                key={activeNeedIndex}
                className="font-semibold text-accent-yellow animate-in fade-in-0 slide-in-from-bottom-1 duration-500 motion-reduce:animate-none"
              >
                {ROTATING_NEEDS[activeNeedIndex]}
              </span>
            </motion.div>

            <motion.div
              variants={heroIntroItemVariants}
              aria-label="Pharmacy services"
              className="flex flex-wrap items-center gap-x-2.5 gap-y-2"
            >
              <Badge
                variant="outline"
                className="gap-1.5 border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm"
              >
                <HeartPulse aria-hidden="true" className="h-3.5 w-3.5 text-accent-green" />
                Expert pharmacists
              </Badge>
              <Separator orientation="vertical" className="hidden h-4 sm:block" />
              <Badge
                variant="outline"
                className="gap-1.5 border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground shadow-sm"
              >
                <Truck aria-hidden="true" className="h-3.5 w-3.5 text-accent-green" />
                Lagos delivery
              </Badge>
            </motion.div>

            {/* Clear routes into store, categories, and pharmacist support */}
            <motion.div
              variants={heroIntroItemVariants}
              className="flex w-full flex-col items-stretch gap-2.5 pt-2 md:max-w-sm md:flex-row md:items-center md:gap-3"
            >
              <Button
                asChild
                className="h-11 w-full rounded-xl bg-accent p-2 font-semibold text-background shadow-[-7px_-7px_0_hsl(var(--accent)/0.28),-12px_-12px_24px_hsl(var(--foreground)/0.48),inset_2px_2px_0_hsl(var(--accent-foreground)/0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-mint hover:shadow-[-9px_-9px_0_hsl(var(--accent)/0.34),-16px_-16px_30px_hsl(var(--foreground)/0.58),inset_2px_2px_0_hsl(var(--accent-foreground)/0.75)] active:translate-y-0 focus-visible:ring-2 focus-visible:ring-accent-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-forest motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:w-auto md:max-w-[200px] md:px-6"
              >
                <Link href="/store">
                  <span>Pharmacy</span>
                  <motion.span
                    aria-hidden="true"
                    className="ml-2 inline-flex"
                    animate={prefersReducedMotion ? { x: 0 } : { x: [0, 5, 0] }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                  >
                    <ArrowRight className="h-4 w-4" />
                  </motion.span>
                </Link>
              </Button>

              {enableSupermarket ? (
                <Button
                  asChild
                  variant="outline"
                  className="h-10 w-full rounded-xl border-2 border-accent bg-transparent p-2 font-semibold text-accent shadow-[-6px_-6px_0_hsl(var(--accent)/0.22),-10px_-10px_20px_hsl(var(--foreground)/0.34),inset_1px_1px_0_hsl(var(--accent)/0.3)] transition-all hover:-translate-y-0.5 hover:bg-forest-foreground/15 hover:shadow-[-8px_-8px_0_hsl(var(--accent)/0.3),-14px_-14px_26px_hsl(var(--foreground)/0.46),inset_1px_1px_0_hsl(var(--accent)/0.42)] focus-visible:ring-2 focus-visible:ring-accent-yellow motion-reduce:transition-none motion-reduce:hover:translate-y-0 md:w-auto md:flex-none md:px-4 md:text-sm"
                >
                  <Link href="/supermarket">Supermarket</Link>
                </Button>
              ) : null}

              {/* <div className="flex items-center gap-2 sm:gap-3">
                
                <Link
                  href="/contact"
                  className="inline-flex h-10 flex-1 items-center justify-center whitespace-nowrap rounded-xl px-3.5 font-semibold text-accent transition-colors hover:bg-forest-foreground/10 hover:text-forest-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow sm:flex-none sm:text-sm"
                >
                  Ask a pharmacist
                </Link>
              </div> */}
            </motion.div>
          </motion.div>

          <motion.aside
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.65,
              delay: prefersReducedMotion ? 0 : 0.35,
              ease: "easeOut",
            }}
            aria-label="Pharmacy services and support"
            className="mx-auto flex w-full max-w-[430px] flex-col gap-3 overflow-visible py-1 sm:gap-4 lg:ml-auto"
          >
            <Card className="relative isolate overflow-hidden rounded-3xl border-accent/15 bg-background p-5 text-foreground shadow-[0_24px_70px_-28px_hsl(var(--accent)/0.55)] transition-transform duration-300 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 z-0 h-40 w-40 rounded-full bg-accent/15 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 z-0 h-36 w-36 rounded-full bg-accent-secondary/15 blur-3xl"
              />
              <div className="relative z-10 flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent shadow-inner">
                  <MessageCircle aria-hidden="true" className="h-5 w-5" />
                </span>
                <div className="min-w-0 pt-0.5">
                  <Badge
                    variant="outline"
                    className="mb-2 border-accent/20 bg-background text-[10px] font-bold uppercase tracking-[0.12em] text-accent"
                  >
                    Pharmacist support
                  </Badge>
                  <h2 className="text-lg font-bold leading-tight tracking-tight text-foreground sm:text-xl">
                    Need help choosing?
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Get free, confidential guidance from a pharmacist.
                  </p>
                </div>
              </div>
              <Button
                asChild
                className="relative z-10 mt-5 h-11 w-full rounded-xl bg-accent font-semibold text-accent-foreground shadow-md shadow-accent/25 transition-all hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-lg hover:shadow-accent/30 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
              >
                <Link href="/pharmacist">
                  Talk to a pharmacist
                  <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </Button>
            </Card>

            <Card className="flex items-center gap-3 rounded-2xl border-accent/15 bg-background p-4 text-foreground shadow-[0_16px_40px_-24px_hsl(var(--accent)/0.45)] transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-[min(100%,330px)] sm:self-end">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-secondary/15 text-accent">
                <Truck aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-foreground">Lagos delivery</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Pharmacy essentials, delivered to your doorstep.
                </p>
              </div>
              <Badge variant="secondary" className="ml-auto shrink-0 text-[10px]">
                Shop online
              </Badge>
            </Card>
          </motion.aside>
          </div>
        </div>
      </div>
      <ContactPouch />
    </section>
  );
};

export default Hero;