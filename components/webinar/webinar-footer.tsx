import Link from 'next/link'
import { CookiePreferencesButton } from '@/components/cookie-consent/cookie-preferences-button'

export function WebinarFooter() {
  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-violet-200/75 md:flex-row md:items-center md:justify-between md:px-8">
        <p>&copy; {new Date().getFullYear()} InterRoom. All rights reserved.</p>
        <nav aria-label="Legal" className="flex gap-6">
          <Link href="/privacy" className="underline-offset-4 hover:text-white hover:underline">
            Privacy Policy
          </Link>
          <Link href="/terms-conditions" className="underline-offset-4 hover:text-white hover:underline">
            Terms &amp; Conditions
          </Link>
          <CookiePreferencesButton className="underline-offset-4 hover:text-white hover:underline" />
        </nav>
      </div>
    </footer>
  )
}
