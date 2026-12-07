import Image from "next/image";

export default function BrandLogo({
  size = "md",
  className = "",
  priority = false,
}: {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  priority?: boolean;
}) {
  const dim = size === "sm" ? 38 : size === "md" ? 58 : size === "lg" ? 118 : 156;
  const src = size === "sm" ? "/emblem.webp" : "/logo.webp";

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: dim, height: dim }}
    >
      <Image
        src={src}
        alt="لوگو مو کات"
        fill
        sizes={`${dim}px`}
        className="object-contain object-center drop-shadow-[0_6px_26px_rgba(255,255,255,0.28)]"
        priority={priority}
      />
    </div>
  );
}
