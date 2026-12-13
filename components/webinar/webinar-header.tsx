import Image from 'next/image'

export function WebinarHeader() {
  return (
    <header className="mx-auto flex w-full items-center px-4 py-2 sm:px-5 lg:px-6">
      <Image src="/interroom-logo.png" alt="InterRoom" width={160} height={40} className="h-8 w-auto" priority />
    </header>
  )
}
