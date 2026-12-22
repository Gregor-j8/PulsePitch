interface SkeletonRowsProps {
  count?: number;
  label?: string;
}

export const SkeletonRows = ({ count = 4, label = "Loading" }: SkeletonRowsProps) => (
  <div role="status" aria-label={label} className="space-y-3">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex animate-pulse items-center gap-3">
        <div className="h-9 w-9 flex-shrink-0 rounded-full bg-neutral-200" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-3/5 rounded bg-neutral-200" />
          <div className="h-2.5 w-2/5 rounded bg-neutral-100" />
        </div>
      </div>
    ))}
  </div>
);
