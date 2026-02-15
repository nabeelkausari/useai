import clsx from "clsx";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={clsx("rounded-lg shimmer", className)}
      aria-hidden="true"
    />
  );
}
