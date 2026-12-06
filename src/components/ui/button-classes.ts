import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "success";
export type ButtonSize = "sm" | "md" | "lg";

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    {
      "bg-brand-600 text-white shadow-sm hover:bg-brand-700 focus-visible:ring-brand-500": variant === "primary",
      "bg-navy-900 text-white shadow-sm hover:bg-navy-800 focus-visible:ring-navy-700 dark:bg-[#1c2d46] dark:text-[#eef4fb] dark:hover:bg-[#243852]":
        variant === "secondary",
      "border border-navy-200 bg-white text-navy-800 shadow-sm hover:bg-navy-50 focus-visible:ring-navy-300":
        variant === "outline",
      "text-navy-600 hover:bg-navy-100 hover:text-navy-900 focus-visible:ring-navy-300": variant === "ghost",
      "bg-red-600 text-white shadow-sm hover:bg-red-700 focus-visible:ring-red-500": variant === "danger",
      "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 focus-visible:ring-emerald-400":
        variant === "success",
    },
    {
      "h-8 px-3 text-xs": size === "sm",
      "h-10 px-4 text-sm": size === "md",
      "h-11 px-5 text-sm": size === "lg",
    },
    className,
  );
}
