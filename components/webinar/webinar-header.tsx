import Image from 'next/image'

export function WebinarHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center px-5 py-5 md:px-8">
      <Image src="/interroom-logo.png" alt="InterRoom" width={160} height={40} className="h-8 w-auto" priority />
    </header>
  )
}
