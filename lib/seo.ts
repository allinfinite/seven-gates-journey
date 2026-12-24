import type { Metadata } from "next";
import { hostedPaymentLink } from "./hosted-checkout";
import { PRICE_CENTS } from "./store-core";

/** Public storefront identity, independent from preview deployment or checkout origin. */
export const SITE_ORIGIN = "https://sevengateskabbalah.com";
export const SITE_NAME = "Seven Gates";
export const HOME_TITLE = "Seven Gates | Guided Kabbalah Meditation & Jewish Prayer";
export const HOME_DESCRIPTION = "Explore seven 90-minute guided Kabbalah meditations through the sefirot, with Hebrew prayers, traditional niggunim, orchestral music and English guidance.";
export const OG_IMAGE = {
  url: "/images/og-seven-gates.jpg",
  width: 1200,
  height: 630,
  alt: "Seven Gates: an illustrated journey through seven luminous gateways in a night landscape.",
  type: "image/jpeg",
};
const urlFor = (path: string) => new URL(path, SITE_ORIGIN).href;
export const PUBLIC_PATHS = ["/", "/contact", "/credits", "/terms", "/privacy", "/refund"] as const;

/** Canonical and social fields are explicit for every public route. */
export function publicMetadata(path: typeof PUBLIC_PATHS[number], title: string, description: string): Metadata {
  const socialTitle = path === "/" ? title : `${title} | ${SITE_NAME}`;
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: { canonical: urlFor(path) },
    robots: { index: process.env.VERCEL_ENV !== "preview", follow: true },
    openGraph: {
      title: socialTitle, description, type: "website", locale: "en_US",
      siteName: SITE_NAME, url: urlFor(path), images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image", title: socialTitle, description,
      images: [{ url: OG_IMAGE.url, alt: OG_IMAGE.alt }],
    },
  };
}

/** The advertised base price isn't an active Offer until every hosted sales gate is valid. */
export function productJsonLd(env: Readonly<Record<string, string | undefined>> = process.env) {
  const offerEnabled = env.VERCEL_ENV !== "preview" && Boolean(hostedPaymentLink(env));
  const price = (PRICE_CENTS / 100).toFixed(2);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": urlFor("/") + "#collection",
    name: "Seven Gates: A Guided Kabbalah Journey",
    url: urlFor("/"),
    image: urlFor(OG_IMAGE.url),
    description: "A digital collection of seven 90-minute journeys: English-guided contemplation, Hebrew prayer and Jewish-inspired orchestral music. 10.5 hours of chaptered MP3 audio. One payment, not a subscription.",
    category: "Guided meditation and Jewish spiritual audio",
    brand: { "@type": "Brand", name: SITE_NAME },
    additionalProperty: [
      { "@type": "PropertyValue", name: "Number of journeys", value: 7 },
      { "@type": "PropertyValue", name: "Total listening time", value: "10.5 hours" },
      { "@type": "PropertyValue", name: "Advertised base price", value: `${price} USD, plus applicable taxes` },
    ],
    ...(offerEnabled ? {
      offers: {
        "@type": "Offer", url: urlFor("/#purchase"),
        price, priceCurrency: "USD", availability: "https://schema.org/InStock",
        priceSpecification: { "@type": "PriceSpecification", price, priceCurrency: "USD", valueAddedTaxIncluded: false },
      },
    } : {}),
  };
}
