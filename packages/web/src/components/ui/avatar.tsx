import clsx from "clsx";

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizes: Record<string, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-16 w-16 text-xl",
};

export function Avatar({ src, name, size = "md", className }: AvatarProps) {
  const initial = name.charAt(0).toUpperCase();

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={clsx(
          "rounded-full object-cover ring-2 ring-border",
          sizes[size],
          className,
        )}
      />
    );
  }

  return (
    <div
      className={clsx(
        "flex items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent-dim font-bold text-bg-base ring-2 ring-border",
        sizes[size],
        className,
      )}
    >
      {initial}
    </div>
  );
}
