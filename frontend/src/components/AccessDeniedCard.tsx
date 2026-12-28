import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

interface AccessDeniedCardProps {
  title?: string;
  message?: string;
}

export function AccessDeniedCard({
  title = "Managers only",
  message = "This page is available only to the TCC core team, leads, and co-leads.",
}: AccessDeniedCardProps) {
  return (
    <div role="alert" className="mx-auto max-w-lg py-6">
      <EmptyState
        icon={Lock}
        title={title}
        description={message}
        action={
          <Button asChild variant="primary">
            <Link href="/">Back to home</Link>
          </Button>
        }
      />
    </div>
  );
}
