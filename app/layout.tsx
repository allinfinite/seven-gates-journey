import type { Metadata } from "next";
import { SITE_ORIGIN, SITE_NAME, HOME_TITLE, HOME_DESCRIPTION, publicMetadata } from "@/lib/seo";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: { default: HOME_TITLE, template: "%s | Seven Gates" },
  description: HOME_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: "Daniel Levy" }],
  creator: "Daniel Levy",
  ...Object.fromEntries(Object.entries(publicMetadata("/", HOME_TITLE, HOME_DESCRIPTION)).filter(([key]) => key !== "title")),
  icons: { icon: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
