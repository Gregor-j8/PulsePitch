export const LoadingSpinner = ({ label = "Loading..." }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-3 py-12 text-neutral-500">
    <span className="h-6 w-6 animate-spin rounded-full border-2 border-primary-200 border-t-primary-600" />
    <span className="text-sm">{label}</span>
  </div>
);

export const FullPageLoader = () => (
  <div className="flex min-h-screen items-center justify-center bg-neutral-50">
    <LoadingSpinner label="Loading PulsePitch..." />
  </div>
);
