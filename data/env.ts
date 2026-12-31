// export const serveraddr ="http://localhost:8000"   
export const serveraddr ="https://servesucco.onrender.com"

// App Name & Branding
export const name = "Caremore Pharmacy"
export const companyName = "Caremore Pharmacy LTD"
export const supermarketName = name.replace(/ Pharmacy$/, " Supermarket")
export const formerBusinessName = "Feature Stack Pharmacy"
export const preferredSocialHandle = "@futuremedpharmacy"
export const pharmacyTagline = "Your neighbourhood pharmacy"
export const useLogo2 = true
export const enableAnimatedBackgrounds = false
export const enableSupermarket = false
export const appNameUpper = name.toUpperCase()
export const appNameLower = name.toLowerCase()
export const appSlug = appNameLower.replace(/[^a-z0-9]+/g, "")
export const appKebab = name
  .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")

// App Domains & URLs
export const appDomain = "healthcliquecare.com"
export const appOrigin = `https://${appDomain}`
export const appUrl = `${appOrigin}/`
export const appDisplayDomain = `www.${appDomain}`
export const appLogo2Url = "/logo2.png"
export const appLogoUrl = useLogo2 ? appLogo2Url : "/app-logo.webp"
export const appLogoLayers = {
  circle: "/logo-circle.webp",
  drug: "/logo-drug.webp",
  lightCircle: "/logo-circle-light.webp",
  lightDrug: "/logo-drug-light.webp",
} as const
export const appSymbolLogoUrl = "/futuremed-pharmacy-symbol.svg"
export const localUrl = "http://localhost:3000"
export const localHttpsUrl = "https://localhost:3000"
export const localHostnames = ["localhost", "127.0.0.1", "::1", "[::1]"]

// Contact & Social
export const pharmacyNeighborhood = "Ikorodu"
export const pharmacyAddress = "Shop 4 Nitel estate gate, beside KRD fuel station, along awolowo Rd ikorodu Lagos"
export const pharmacyMapUrl = `https://maps.google.com/?q=${encodeURIComponent(pharmacyAddress)}`
export const pharmacyMapEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(pharmacyAddress)}&output=embed`
export const productPriceMarkup = 1.3
export const deliveryPricePerKm = 70
export const supportEmail = "caremorepharmacy1@gmail.com"
export const pharmacyPhoneNumbers = [
  { display: "08054685586", tel: "+2348054685586", whatsapp: "2348054685586" },
  { display: "07033818380", tel: "+2347033818380", whatsapp: "2348054685586" },
  { display: "08068341592", tel: "+2348068341592", whatsapp: "2348054685586" },
] as const
export const pharmacyWhatsappNumber = pharmacyPhoneNumbers[0].whatsapp
export const pharmacyWhatsappUrl = `https://wa.me/${pharmacyWhatsappNumber}`
export const pharmacyWebsiteUrl = "https://www.caremorepharmacy.com"
export const pharmacyWebsiteDomain = new URL(pharmacyWebsiteUrl).host
export const pharmacyOpeningHours = [
  { days: "Monday to Saturday", hours: "8am to 10pm" },
  { days: "Sunday", hours: "2pm to 9pm" },
] as const
export const facebookUrl = "https://www.facebook.com/share/199X1DTWGw/"
export const instagramUrl = "https://www.instagram.com/healthclique_specialties?utm_source=qr"
export const socials = [
  { icon: "linkedin", path: "https://www.linkedin.com/in/ololade-adepoju-0501b9284" },
  { icon: "facebook", path: facebookUrl },
  { icon: "whatsapp", path: pharmacyWhatsappUrl },
  { icon: "instagram", path: "https://www.instagram.com/adepoju1481?igsh=cTI4dGFzODgyd3Jy" },
  { icon: "email", path: `mailto:${supportEmail}` },
] as const;

export const SEO_CONFIG = {
  description: "Professional care, honest advice, and genuine products at fair prices.",
  fullName: name,
  name,
  slogan: pharmacyTagline,
}

export const SYSTEM_CONFIG = {
  redirectAfterSignIn: "/dashboard/uploads",
  redirectAfterSignUp: "/dashboard/uploads",
}
