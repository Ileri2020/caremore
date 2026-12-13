"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MessageCircle, X } from "lucide-react";
import { useState } from "react";
import { socials } from "@/data/env";
import { socialIcons } from "@/components/utility/social";

export default function ContactPouch() {
  const [pouchOpen, setPouchOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion() ?? false;

  return (
    <div className="fixed bottom-4 right-4 z-[70]">
      <AnimatePresence>
        {pouchOpen &&
          socials.map((item, index) => {
            const angle =
              Math.PI + (Math.PI / 2) * (index / Math.max(1, socials.length - 1));
            const radius = 88;
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;

            return (
              <motion.a
                key={item.icon}
                href={item.path}
                target={item.path.startsWith("mailto:") ? undefined : "_blank"}
                rel={item.path.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                aria-label={`Contact us via ${item.icon}`}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0, x, y }
                    : { opacity: 0, scale: 0.3, x: 0, y: 0 }
                }
                animate={{ opacity: 1, scale: 1, x, y }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, x, y }
                    : { opacity: 0, scale: 0.3, x: 0, y: 0 }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.01 }
                    : {
                        type: "spring",
                        stiffness: 360,
                        damping: 22,
                        delay: index * 0.035,
                      }
                }
                className="absolute flex h-11 w-11 items-center justify-center rounded-full border border-accent/20 bg-background text-lg text-accent shadow-lg shadow-accent/25"
                style={{ left: 6, top: 6 }}
              >
                {socialIcons[item.icon]}
              </motion.a>
            );
          })}
      </AnimatePresence>
      <button
        type="button"
        aria-label={pouchOpen ? "Close contact links" : "Open contact links"}
        aria-expanded={pouchOpen}
        onClick={() => setPouchOpen((open) => !open)}
        className="relative flex h-14 w-14 items-center justify-center rounded-full border border-primary-foreground/30 bg-gradient-to-br from-accent-green to-primary text-primary-foreground shadow-xl shadow-accent/40 transition-shadow hover:shadow-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow focus-visible:ring-offset-2"
      >
        {pouchOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  );
}
