"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import { Clock3, HeartPulse, ShieldCheck } from "lucide-react";
import {
  companyName,
  name,
  pharmacyAddress,
  pharmacyMapUrl,
  pharmacyOpeningHours,
  pharmacyPhoneNumbers,
  pharmacyWhatsappUrl,
  supportEmail,
} from "@/data/env";

const commitments = [
  {
    title: "Quality",
    description: "We are committed to providing quality-assured healthcare products and professional pharmaceutical services.",
  },
  {
    title: "Compassion",
    description: "We treat everyone with empathy, respect, dignity, and genuine concern.",
  },
  {
    title: "Accessibility",
    description: "We strive to make healthcare products and services more accessible and convenient.",
  },
  {
    title: "Trust",
    description: "We uphold professionalism, integrity, and responsible pharmaceutical practice.",
  },
  {
    title: "Innovation",
    description: "We continually embrace better ways to deliver healthcare and improve patients' experiences.",
  },
];

export default function About() {
  return (
    <main className="min-h-screen bg-muted/20 px-4 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl space-y-12">
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-4xl space-y-5 text-center"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{companyName}</p>
          <h1 className="text-4xl font-black tracking-tight text-foreground md:text-5xl">About Us</h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            At Caremore Pharmacy, we believe that healthcare is about caring for people, improving lives, restoring hope, and building healthier communities.
          </p>
        </motion.header>

        <section aria-labelledby="our-story-heading" className="space-y-6 rounded-3xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-10">
          <div className="flex items-center gap-3">
            <HeartPulse className="h-8 w-8 shrink-0 text-primary" />
            <h2 id="our-story-heading" className="text-2xl font-bold md:text-3xl">Our Story</h2>
          </div>
          <p className="text-lg font-semibold leading-relaxed text-foreground">
            Our story is built around one simple but powerful belief: Everyone deserves access to quality, affordable, and compassionate healthcare.
          </p>
          <p className="leading-relaxed text-muted-foreground">
            We established Caremore Pharmacy with a vision to make reliable pharmaceutical care accessible, convenient, and centred on the needs of every individual and family we serve.
          </p>
          <p className="leading-relaxed text-muted-foreground">
            We are embracing smarter ways to bring quality healthcare closer to your doorstep through innovation such as telemedicine consultation, online pharmacy services and medication ordering, Point of care screening services, Health insurance collaboration, and convenient medication delivery.
          </p>
        </section>

        <section aria-labelledby="commitments-heading" className="space-y-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <h2 id="commitments-heading" className="text-3xl font-bold">Our Commitments</h2>
            <p className="text-muted-foreground">The principles that guide how we care for our community.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {commitments.map((commitment) => (
              <article key={commitment.title} className="rounded-2xl border border-primary/10 bg-background/80 p-6 shadow-sm">
                <ShieldCheck className="mb-4 h-7 w-7 text-primary" />
                <h3 className="mb-2 text-lg font-semibold">{commitment.title}</h3>
                <p className="leading-relaxed text-muted-foreground">{commitment.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-label="Our vision and mission" className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-accent/25 bg-gradient-to-br from-background via-accent/10 to-accent/20 p-6 shadow-sm md:p-8">
            <h2 className="mb-3 text-2xl font-bold">Our Vision</h2>
            <p className="leading-relaxed text-muted-foreground">
              To become a trusted and innovative healthcare partner, making quality pharmaceutical care accessible to every household.
            </p>
          </article>
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <h2 className="mb-3 text-2xl font-bold">Our Mission</h2>
            <p className="leading-relaxed text-muted-foreground">
              To deliver safe, quality, affordable, and patient-centred pharmaceutical services through professionalism, compassion, and innovation.
            </p>
          </article>
        </section>

        <section aria-labelledby="visit-heading" className="rounded-2xl border bg-background p-6 shadow-sm md:p-8">
          <div className="mb-6">
            <h2 id="visit-heading" className="text-2xl font-bold">Visit or contact us</h2>
            <p className="mt-2 text-muted-foreground">We look forward to hearing from you.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-4">
              <a
                href={pharmacyMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Find ${name} at ${pharmacyAddress}`}
                className="flex items-start gap-3 hover:text-primary"
              >
                <Image src="/contact-icons/address.svg" alt="" width={20} height={20} className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{pharmacyAddress}</span>
              </a>
              <a href={`mailto:${supportEmail}`} aria-label={`Email ${name} at ${supportEmail}`} className="flex items-center gap-3 hover:text-primary">
                <Image src="/contact-icons/email.png" alt="" width={24} height={24} className="h-6 w-6 shrink-0 object-contain" />
                <span>{supportEmail}</span>
              </a>
              <div className="space-y-2">
                {pharmacyPhoneNumbers.map((phone) => (
                  <a key={phone.tel} href={`tel:${phone.tel}`} className="flex items-center gap-3 hover:text-primary">
                    <Image src="/contact-icons/phone.webp" alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                    <span>{phone.display}</span>
                  </a>
                ))}
                <a href={pharmacyWhatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 text-primary hover:underline">
                  <Image src="/contact-icons/whatsapp.webp" alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                  <span>WhatsApp: {pharmacyPhoneNumbers[0].display}</span>
                </a>
              </div>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <Clock3 className="h-5 w-5 text-primary" />
                Opening hours
              </div>
              <div className="space-y-2 text-muted-foreground">
                {pharmacyOpeningHours.map((schedule) => (
                  <p key={schedule.days}>
                    <span className="font-medium text-foreground">{schedule.days}:</span> {schedule.hours}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
