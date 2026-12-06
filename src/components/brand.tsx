import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  size = "md",
  className,
}: {
  href?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const icon = size === "lg" ? "h-10 w-10 text-lg" : size === "sm" ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm";
  const text = size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base";
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "flex items-center justify-center rounded-xl bg-navy-900 font-bold text-white shadow-sm dark:bg-brand-600",
          icon,
        )}
        aria-hidden
      >
        ৳
      </span>
      <span className={cn("font-semibold tracking-tight text-navy-900", text)}>
        RentEase <span className="text-brand-600">BD</span>
      </span>
    </Link>
  );
}
