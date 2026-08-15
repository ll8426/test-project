import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

function Svg(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    />
  );
}

export const Icons = {
  plus: (p: IconProps) => (
    <Svg {...p}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  folder: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 7h6l2 2h8v10H4z" />
    </Svg>
  ),
  save: (p: IconProps) => (
    <Svg {...p}>
      <path d="M5 4h11l3 3v13H5z" />
      <path d="M8 4v6h8" />
    </Svg>
  ),
  undo: (p: IconProps) => (
    <Svg {...p}>
      <path d="M9 8H5V4" />
      <path d="M5 8a8 8 0 1 1-1.2 6" />
    </Svg>
  ),
  redo: (p: IconProps) => (
    <Svg {...p}>
      <path d="M15 8h4V4" />
      <path d="M19 8a8 8 0 1 0 1.2 6" />
    </Svg>
  ),
  zoomIn: (p: IconProps) => (
    <Svg {...p}>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4-4M11 8v6M8 11h6" />
    </Svg>
  ),
  zoomOut: (p: IconProps) => (
    <Svg {...p}>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4-4M8 11h6" />
    </Svg>
  ),
  fit: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  ),
  download: (p: IconProps) => (
    <Svg {...p}>
      <path d="M12 4v10M8 10l4 4 4-4M5 20h14" />
    </Svg>
  ),
  cursor: (p: IconProps) => (
    <Svg {...p}>
      <path d="M5 3l14 8-6 2-2 6z" />
    </Svg>
  ),
  move: (p: IconProps) => (
    <Svg {...p}>
      <path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4" />
    </Svg>
  ),
  image: (p: IconProps) => (
    <Svg {...p}>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.4" />
      <path d="M7 17l4-4 3 3 2-2 3 3" />
    </Svg>
  ),
  text: (p: IconProps) => (
    <Svg {...p}>
      <path d="M6 6h12M12 6v12M9 18h6" />
    </Svg>
  ),
  brush: (p: IconProps) => (
    <Svg {...p}>
      <path d="M5 19c2 0 3-1 3-3 2 4 8-2 11-5l-4-4C12 10 6 16 10 18c-2 0-5 1-5 1z" />
    </Svg>
  ),
  eraser: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 16l8-8 6 6-6 6H8z" />
      <path d="M8 20h12" />
    </Svg>
  ),
  cutout: (p: IconProps) => (
    <Svg {...p}>
      <circle cx="7" cy="17" r="2.2" />
      <circle cx="17" cy="7" r="2.2" />
      <path d="M8.6 15.4L15.4 8.6" />
    </Svg>
  ),
  crop: (p: IconProps) => (
    <Svg {...p}>
      <path d="M7 3v14h14" />
      <path d="M3 7h14v14" />
    </Svg>
  ),
  shape: (p: IconProps) => (
    <Svg {...p}>
      <rect x="4" y="6" width="8" height="8" />
      <circle cx="16.5" cy="14.5" r="3.5" />
    </Svg>
  ),
  sticker: (p: IconProps) => (
    <Svg {...p}>
      <path d="M6 4h9l5 5v11H6z" />
      <path d="M15 4v5h5" />
    </Svg>
  ),
  eye: (p: IconProps) => (
    <Svg {...p}>
      <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
      <circle cx="12" cy="12" r="2.2" />
    </Svg>
  ),
  eyeOff: (p: IconProps) => (
    <Svg {...p}>
      <path d="M4 5l16 14M9.5 9.6A3 3 0 0 0 12 15c4.5 0 8-6 8-6a13 13 0 0 0-4-3.2M6.1 6.7C4.2 8.1 3 10 3 12s3.5 6 9 6c1.4 0 2.7-.3 3.9-.8" />
    </Svg>
  ),
  lock: (p: IconProps) => (
    <Svg {...p}>
      <rect x="6" y="11" width="12" height="9" rx="1.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  ),
  unlock: (p: IconProps) => (
    <Svg {...p}>
      <rect x="6" y="11" width="12" height="9" rx="1.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0" />
    </Svg>
  ),
  trash: (p: IconProps) => (
    <Svg {...p}>
      <path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" />
    </Svg>
  ),
  up: (p: IconProps) => (
    <Svg {...p}>
      <path d="M6 14l6-6 6 6" />
    </Svg>
  ),
  down: (p: IconProps) => (
    <Svg {...p}>
      <path d="M6 10l6 6 6-6" />
    </Svg>
  ),
  close: (p: IconProps) => (
    <Svg {...p}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  ),
  layers: (p: IconProps) => (
    <Svg {...p}>
      <path d="M12 4l9 5-9 5-9-5z" />
      <path d="M3 14l9 5 9-5" />
    </Svg>
  ),
  check: (p: IconProps) => (
    <Svg {...p}>
      <path d="M5 12l5 5 9-10" />
    </Svg>
  ),
};
