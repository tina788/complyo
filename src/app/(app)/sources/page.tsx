import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'

export default async function Page() {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white rounded-lg border border-[#E4E8EF] p-8 text-center">
        <p className="text-[13px] text-[#6B7A99]">Module en cours de développement.</p>
        <p className="text-[11px] text-[#6B7A99] mt-2">
          Utilisez{' '}
          <a href="https://loi25-app.vercel.app" className="text-[#0057D9] underline" target="_blank">
            loi25-app.vercel.app
          </a>{' '}
          pendant la migration.
        </p>
      </div>
      <div className="mt-4 text-[10px] text-[#6B7A99] border-t border-[#E4E8EF] pt-4">
        ℹ Information à titre informatif — non un avis juridique · Sources au 1er avril 2026
      </div>
    </div>
  )
}
