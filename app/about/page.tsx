"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import {
  Activity,
  Clock3,
  HeartPulse,
  MessageCircle,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import {
  companyName,
  formerBusinessName,
  name,
  pharmacyAddress,
  pharmacyMapUrl,
  pharmacyNeighborhood,
  pharmacyOpeningHours,
  pharmacyPhoneNumbers,
  pharmacyTagline,
  pharmacyWebsiteDomain,
  pharmacyWhatsappUrl,
  supportEmail,
} from "@/data/env";

const services = [
  {
    icon: <Pill className="h-6 w-6 text-primary" />,
    title: "Sourcing and supply",
    description: "We source rare medicines and supply medicines, medical devices, and vaccines to individuals, hospitals, and other health-related institutions.",
  },
  {
    icon: <Activity className="h-6 w-6 text-primary" />,
    title: "Vaccination services",
    description: "Vaccinations for adults and children, including travel vaccines. Available vaccines include hepatitis A and B, typhoid, chickenpox, cholera, measles, and rotavirus.",
  },
  {
    icon: <Stethoscope className="h-6 w-6 text-primary" />,
    title: "Point-of-care rapid tests",
    description: "Rapid testing is available for malaria, typhoid, H. pylori, hepatitis B, tuberculosis, sexually transmitted infections, HIV, and more.",
  },
  {
    icon: <MessageCircle className="h-6 w-6 text-primary" />,
    title: "Medication therapy management",
    description: "Personalized medication reviews and counselling help identify duplication, interactions, and adverse reactions; support adherence; monitor treatment; and guide follow-up or referrals.",
  },
  {
    icon: <ShieldCheck className="h-6 w-6 text-primary" />,
    title: "HMO fulfilment centre",
    description: "Collect medications approved by your HMO. Our partner HMOs include Wella Health, Famasi Africa, and LASHMA (Lagos State).",
  },
  {
    icon: <HeartPulse className="h-6 w-6 text-primary" />,
    title: "Online ordering and delivery",
    description: `Order through ${pharmacyWebsiteDomain} or WhatsApp at ${pharmacyPhoneNumbers[0].display}, with door-to-door delivery.`,
  },
  {
    icon: <Users className="h-6 w-6 text-primary" />,
    title: "Sponsored community outreach",
    description: "We partner with cooperatives, churches, mosques, community organizations, and estates to organize and deliver medical outreach.",
  },
];

const reasons = [
  "Medicine and medical-supply sourcing for individuals and health institutions.",
  "Adult, child, and travel vaccination services.",
  "Point-of-care rapid testing and pharmacist-led medication counselling.",
  "Medication collection through partner HMO plans.",
  "Online ordering, door-to-door delivery, and community health outreach.",
];

export default function About() {
  return (
    <main className="min-h-screen bg-muted/20 px-4 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl space-y-12">
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl space-y-4 text-center"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{companyName}</p>
          <h1 className="text-4xl font-black tracking-tight text-foreground md:text-5xl">
            {pharmacyTagline}
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            {name} is a pharmacist-led community pharmacy in {pharmacyNeighborhood}, offering professional care,
            medicine sourcing, vaccination, rapid testing, and medication therapy support.
          </p>
          <p className="text-sm text-muted-foreground">Formerly {formerBusinessName}</p>
        </motion.header>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <Users className="mb-4 h-8 w-8 text-primary" />
            <h2 className="mb-3 text-2xl font-bold">About {name}</h2>
            <p className="leading-relaxed text-muted-foreground">
              We serve individuals, families, hospitals, and other health-related institutions in {pharmacyNeighborhood}
              and nearby communities. Our pharmacy team supports medicine sourcing, vaccination, rapid testing,
              medication reviews, and HMO prescription fulfilment.
            </p>
          </article>
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <ShieldCheck className="mb-4 h-8 w-8 text-primary" />
            <h2 className="mb-3 text-2xl font-bold">Our promise</h2>
            <p className="leading-relaxed text-muted-foreground">
              {name} brings professional pharmacy services closer to our community through clear medication
              guidance, online ordering, door-to-door delivery, and outreach with local organizations.
            </p>
          </article>
        </section>

        <section aria-labelledby="services-heading" className="space-y-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <h2 id="services-heading" className="text-3xl font-bold">How we can help</h2>
            <p className="text-muted-foreground">
              Pharmacy and community health services for individuals, families, and healthcare providers.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <article
                key={service.title}
                className="rounded-2xl border border-primary/10 bg-background/80 p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  {service.icon}
                </div>
                <h3 className="mb-2 text-lg font-semibold">{service.title}</h3>
                <p className=" leading-relaxed text-muted-foreground">{service.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-6 shadow-md shadow-accent/20 md:p-8">
          <div className="grid gap-6 md:grid-cols-[0.8fr_1.2fr] md:items-center">
            <div>
              <HeartPulse className="mb-4 h-9 w-9 text-primary" />
              <h2 className="text-2xl font-bold">Care that puts people first</h2>
              <p className="mt-2 leading-relaxed text-muted-foreground">
                Our locally rooted team is committed to fair prices, accessible advice, and
                pharmacist-led care.
              </p>
            </div>
            <ul className="space-y-3">
              {reasons.map((reason) => (
                <li key={reason} className="flex items-start gap-3 leading-relaxed">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="visit-heading" className="rounded-2xl border bg-background p-6 shadow-sm md:p-8">
          <div className="mb-6">
            <h2 id="visit-heading" className="text-2xl font-bold">Visit or contact us</h2>
            <p className="mt-2 text-muted-foreground">We look forward to welcoming you to our {pharmacyNeighborhood} pharmacy.</p>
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
              <a
                href={`mailto:${supportEmail}`}
                aria-label={`Email ${name} at ${supportEmail}`}
                title={supportEmail}
                className="flex items-center gap-3 hover:text-primary"
              >
                <Image src="/contact-icons/email.png" alt="" width={24} height={24} className="h-6 w-6 shrink-0 object-contain" />
                <span>{supportEmail}</span>
              </a>
              <div className="flex flex-wrap gap-3">
                {pharmacyPhoneNumbers.map((phone) => (
                  <div key={phone.tel} className="flex items-center gap-2">
                    <a
                      href={`tel:${phone.tel}`}
                      aria-label={`Call ${name} at ${phone.display}`}
                      title={`Call ${phone.display}`}
                      className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Image src="/contact-icons/phone.webp" alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                    </a>
                    <span>{phone.display}</span>
                    <a
                      href={pharmacyWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`WhatsApp ${name} at ${phone.display}`}
                      title={`WhatsApp ${phone.display}`}
                      className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Image src="/contact-icons/whatsapp.webp" alt="" width={28} height={28} className="h-7 w-7 object-contain" />
                    </a>
                  </div>
                ))}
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
