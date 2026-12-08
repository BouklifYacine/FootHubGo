import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * The FootHubGo logo (`public/icons/icon.svg`, the app icon): decorative, the name is always written
 * next to it. Used by the public header and footer, the auth pages and the 404.
 */
export function BrandMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <Image
      src="/icons/icon.svg"
      alt=""
      aria-hidden
      width={size}
      height={size}
      className={cn("shrink-0 rounded-[22%]", className)}
    />
  );
}
