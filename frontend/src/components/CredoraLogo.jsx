export default function CredoraLogo({
  size = 'sm',
  layout = 'compact',
  animate = true,
  className = '',
}) {
  const iconSize =
    size === 'lg' ? 'h-24 w-24' : size === 'md' ? 'h-12 w-12' : 'h-8 w-8';

  const wordmarkClass =
    size === 'lg'
      ? 'text-2xl tracking-[0.32em]'
      : 'text-sm tracking-[0.22em]';

  return (
    <div
      className={`inline-flex ${
        layout === 'stacked' ? 'flex-col items-center gap-4' : 'items-center gap-2.5'
      } ${className}`}
    >
      <svg
        viewBox="0 0 100 112"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        {/* 1. Padlock Shackle (0.0s - 0.45s) */}
        <path
          d="M 33 44 V 30 A 17 17 0 0 1 67 30 V 42"
          stroke="currentColor"
          strokeWidth="8.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={animate ? 'credora-trace-shackle' : ''}
        />

        {/* 2. Left Curved 'C' Body (0.35s - 0.90s) */}
        <path
          d="M 38 48 A 24 24 0 1 0 54 92"
          stroke="currentColor"
          strokeWidth="8.5"
          strokeLinecap="round"
          className={animate ? 'credora-trace-c' : ''}
        />

        {/* 3. Rupee Top Bar (0.90s - 1.20s) */}
        <path
          d="M 44 48 H 76"
          stroke="#10b981"
          strokeWidth="7.5"
          strokeLinecap="round"
          className={animate ? 'credora-trace-bar1' : ''}
        />

        {/* 4. Rupee Middle Bar (1.10s - 1.40s) */}
        <path
          d="M 44 60 H 76"
          stroke="#10b981"
          strokeWidth="7.5"
          strokeLinecap="round"
          className={animate ? 'credora-trace-bar2' : ''}
        />

        {/* 5. Rupee Curve & Diagonal Tail (1.30s - 1.90s) */}
        <path
          d="M 54 48 A 14 14 0 0 1 54 74 H 45 L 67 96"
          stroke="#10b981"
          strokeWidth="8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={animate ? 'credora-trace-rupee' : ''}
        />
      </svg>

      <span
        className={`font-sans font-bold uppercase select-none ${wordmarkClass} ${
          animate ? 'credora-wordmark-reveal' : ''
        }`}
      >
        CREDORA
      </span>
    </div>
  );
}
