export default function Logo({ className = 'w-8 h-8' }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="logoGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="url(#logoGrad)" />
      <g fill="#fff">
        <rect x="14" y="34" width="6" height="16" rx="1.5" />
        <rect x="24" y="26" width="6" height="24" rx="1.5" />
        <rect x="34" y="18" width="6" height="32" rx="1.5" />
        <rect x="44" y="10" width="6" height="40" rx="1.5" />
      </g>
    </svg>
  )
}
