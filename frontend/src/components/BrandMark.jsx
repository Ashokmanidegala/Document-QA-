export function BrandMark({ className = 'size-6' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="3.75"
        y="2.75"
        width="13.5"
        height="18.5"
        rx="1.75"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M7 8h7M7 11.5h7M7 15h4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="19.25" cy="15" r="2.25" fill="var(--cite)" />
    </svg>
  )
}
