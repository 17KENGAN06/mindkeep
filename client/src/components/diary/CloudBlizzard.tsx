import type { SVGProps } from 'react';
import type { LucideProps } from 'lucide-react';

/** A cloud with snow and wind, drawn like the lucide icons (no such icon in the set). */
export function CloudBlizzard({
  size = 24,
  strokeWidth = 2,
  color = 'currentColor',
  absoluteStrokeWidth: _absolute,
  ...props
}: LucideProps & SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
      <path d="M7 15h.01" />
      <path d="M7 19.5h.01" />
      <path d="M10 17.5h.01" />
      <path d="M13 15.5h5a1.75 1.75 0 1 1-1.75 1.75" />
      <path d="M13 20h4" />
    </svg>
  );
}
