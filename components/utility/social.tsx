"use client"
import Image from "next/image"
import { FaLinkedin, FaFacebook, FaWhatsapp, FaInstagram, FaEnvelope } from "react-icons/fa"
import { socials } from "@/data/env"

export const socialIcons = {
  linkedin: <FaLinkedin />,
  facebook: <FaFacebook />,
  whatsapp: <FaWhatsapp />,
  instagram: <FaInstagram />,
  email: <FaEnvelope />,
}

const socialImageSources: Partial<Record<keyof typeof socialIcons, string>> = {
  facebook: "/contact-icons/facebook.webp",
  whatsapp: "/contact-icons/whatsapp.webp",
  instagram: "/contact-icons/instagram.webp",
  email: "/contact-icons/email.png",
}

const Social = ( prop: { containerStyles : string, iconStyles: string} ) => {
  return (
    <div className={prop.containerStyles}>
      {socials.map((item) => {
        const imageSource = socialImageSources[item.icon]
        return (
            <a
              key={item.icon}
              href={item.path}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.icon === "email" ? "Email us" : `Visit our ${item.icon} page`}
              className={prop.iconStyles}
            >
                {imageSource ? (
                  <Image src={imageSource} alt="" width={24} height={24} className="h-6 w-6 object-contain" />
                ) : (
                  socialIcons[item.icon]
                )}
            </a>
        );
      })}
    </div>
  )
}

export default Social




