import type { SVGProps } from 'react'

export function Mark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="20" cy="20" r="17" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.4" />
      <circle cx="20" cy="20" r="11.5" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1.2" />
      <path d="M20 33V15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M20 21.5c0-4.7 3.4-8.2 8-8.2 0 4.6-3.4 8.2-8 8.2Z" fill="currentColor" />
      <path d="M20 27.5c0-3.6-2.8-6.2-6.3-6.2 0 3.5 2.8 6.2 6.3 6.2Z" fill="currentColor" fillOpacity="0.55" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="brand-word">
      Vitalis<span className="brand-dot">.</span>
    </span>
  )
}
