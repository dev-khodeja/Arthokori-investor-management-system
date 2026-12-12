import logoUrl from '../assets/arthokori-logo.png';

const HEIGHTS = { xs: 26, sm: 32, md: 42, lg: 58, xl: 80 };
const RATIO = 819 / 268;
const FILL = {
  light: '#ffffff',
  dark: '#0f1a33',
  gold: 'linear-gradient(100deg, #b48c41 0%, #ead39c 40%, #c79f55 65%, #f3e3b8 100%)',
};

export default function Logo({ variant = 'dark', size = 'md', className = '' }) {
  const h = HEIGHTS[size] || HEIGHTS.md;
  return (
    <span
      role="img"
      aria-label="Arthokori"
      className={`inline-block shrink-0 align-middle ${className}`}
      style={{
        height: h,
        width: Math.round(h * RATIO),
        background: FILL[variant] || FILL.dark,
        WebkitMaskImage: `url(${logoUrl})`,
        maskImage: `url(${logoUrl})`,
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'left center',
        maskPosition: 'left center',
      }}
    />
  );
}
