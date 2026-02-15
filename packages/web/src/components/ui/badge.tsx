import clsx from "clsx";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "default" | "accent" | "success" | "error";
  className?: string;
}

const variants: Record<string, string> = {
  default: "bg-bg-surface-2 text-text-secondary border-border",
  accent: "bg-accent/10 text-accent border-accent/20",
  success: "bg-success/10 text-success border-success/20",
  error: "bg-error/10 text-error border-error/20",
};

export function Badge({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        variants[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
