import clsx from "clsx";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  glow?: boolean;
}

export function Card({ children, className, glow }: CardProps) {
  return (
    <div
      className={clsx(
        "rounded-xl border border-border bg-bg-surface-1 p-6",
        glow && "glow-accent border-border-accent",
        className,
      )}
    >
      {children}
    </div>
  );
}
