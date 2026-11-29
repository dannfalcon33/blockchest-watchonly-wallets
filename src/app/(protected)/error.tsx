"use client";

import { StatePanel } from "@/components/ui/StatePanel";

export default function ProtectedError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="page-stack">
      <StatePanel
        variant="error"
        title="Unable to render terminal view"
        description="An unexpected error occurred while loading this protected view. No private data was exposed."
        actionLabel="Retry View"
        onAction={reset}
      />
    </div>
  );
}
