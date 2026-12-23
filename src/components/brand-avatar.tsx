import { BRANDS, type Brand, brandLogo } from "@/lib/brand";

/**
 * A brand's logo: Mr Tan's portrait, or a centre's own. A centre with no logo
 * yet gets a badge of its initials in its own colours. Shape and
 * ring come from `className`, so the same mark serves the login page's circle
 * and the phone menu's rounded square.
 *
 * Sized with width/height attributes as well as styles so it reserves the
 * right space before the image loads, which stops the page shifting under the
 * form as it arrives.
 */
export function BrandLogo({
  brand,
  size,
  className = "",
}: {
  brand: Brand;
  size: number;
  className?: string;
}) {
  // A holiday logo in its season (lib/brand), the usual one otherwise.
  const logo = brandLogo(brand);
  if (!logo) {
    return (
      <span
        role="img"
        aria-label={brand.name}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
        className={`flex shrink-0 items-center justify-center font-bold tracking-tight select-none ${brand.badge} ${className}`}
      >
        {brand.initials}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={size > 64 ? logo.large : logo.small}
      alt={brand.name}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`bg-white object-cover ${className}`}
    />
  );
}

/**
 * The mark on the signed-out pages: the face students should recognise before
 * they log in. Mr Tan's unless told otherwise. The study pet is the mascot
 * inside the app.
 */
export function BrandAvatar({
  brand = BRANDS.mrtan,
  size = 112,
  className = "",
}: {
  brand?: Brand;
  size?: number;
  className?: string;
}) {
  return <BrandLogo brand={brand} size={size} className={`rounded-full shadow-lg ring-4 ring-white/70 ${className}`} />;
}
