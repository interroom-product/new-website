import type { Metadata } from 'next'
import Script from 'next/script'
import { ConsentGate } from '@/components/cookie-consent/consent-gate'

const META_PIXEL_ID = '3109210089419448'

export const metadata: Metadata = {
  title: { default: 'Free Masterclass', template: '%s | InterRoom' },
  description: 'Free InterRoom masterclass on positioning yourself for high-value roles.',
}

export default function NextPlayLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <ConsentGate>
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_PIXEL_ID}');fbq('track','PageView');`}
        </Script>
      </ConsentGate>
      {children}
    </>
  )
}
