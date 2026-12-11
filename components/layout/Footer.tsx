'use client'

export default function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="h-9 flex-shrink-0 border-t border-slate-200/70 bg-white/60 backdrop-blur-md">
      <div className="h-full flex items-center justify-between gap-3 px-4 lg:px-6 text-[11px] text-slate-500">
        <div className="truncate">
          © {currentYear} <span className="font-medium text-slate-700">SKC Caterers</span>
          <span className="hidden sm:inline"> · Established 1989</span>
        </div>
        <div className="hidden md:block truncate">
          Proprietor: <span className="font-medium text-slate-700">Telidevara Rajendraprasad</span>
        </div>
      </div>
    </footer>
  )
}
