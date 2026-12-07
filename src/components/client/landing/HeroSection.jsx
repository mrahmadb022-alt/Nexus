import { Sparkles } from 'lucide-react'
import { useData } from '../../../context/DataContext'
import SampleDataLabel from '../SampleDataLabel'

export default function HeroSection() {
  const { businessSettings } = useData()
  // Without a background photo (a business demo whose file has none) the logo is the hero:
  // larger, with no empty photo frame around it.
  const hasPhoto = Boolean(businessSettings.heroBackground)

  return (
    <section
      className={`relative w-screen ml-[calc(50%-50vw)] mr-[calc(50%-50vw)] overflow-hidden flex flex-col ${
        hasPhoto ? 'min-h-[420px] shadow-card-client-lg' : 'pt-4'
      }`}
    >
      {hasPhoto && (
        <>
          <img src={businessSettings.heroBackground} alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/50 to-transparent" />
        </>
      )}

      <div className="relative z-10 flex flex-col flex-1 p-6 sm:p-8">
        <div className="flex justify-center">
          <div className={`relative shrink-0 ${hasPhoto ? 'w-24 h-24 sm:w-28 sm:h-28' : 'w-52 h-52 sm:w-60 sm:h-60'}`}>
            <div className="absolute -inset-2 rounded-full bg-primary-fixed/60 blur-md animate-glow-pulse pointer-events-none" />
            {businessSettings.logoUrl ? (
              <div className="relative w-full h-full rounded-full bg-surface/90 backdrop-blur-sm shadow-md overflow-hidden">
                <img
                  src={businessSettings.logoUrl}
                  alt={businessSettings.name}
                  className="w-full h-full object-cover object-center"
                />
              </div>
            ) : (
              <div className="relative w-full h-full rounded-full bg-surface/90 backdrop-blur-sm shadow-md flex items-center justify-center">
                <Sparkles className="text-primary" size={36} />
              </div>
            )}
          </div>
        </div>
      </div>
      <SampleDataLabel className="relative z-10 pb-2" />
    </section>
  )
}
