import type React from "react"
import type { Metadata } from "next"
import Script from "next/script"
import "./globals.css"
import { ConsentGate } from "@/components/cookie-consent/consent-gate"
import { CookieConsentBanner } from "@/components/cookie-consent/cookie-consent-banner"

const GOOGLE_ANALYTICS_ID = "G-PJ3KTE8G8C"
const GOOGLE_TAG_MANAGER_ID = "GTM-5Q3K3XBX"

export const metadata: Metadata = {
  title: {
    default: "Loloi Executive Headhunter Search",
    template: "%s | Loloi Executive Search",
  },
  description: "An internal evaluation tool for Loloi's next three executive leaders.",
  generator: "v0.dev",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body>
        <ConsentGate>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`} strategy="afterInteractive" />
          <Script id="google-analytics" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GOOGLE_ANALYTICS_ID}');`}
          </Script>
          <Script id="google-tag-manager" strategy="afterInteractive">
            {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GOOGLE_TAG_MANAGER_ID}');`}
          </Script>
        </ConsentGate>
        {children}
        <CookieConsentBanner />
      </body>
    </html>
  )
}
