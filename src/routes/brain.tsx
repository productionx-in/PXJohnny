import { createFileRoute } from "@tanstack/react-router";
import { Construction } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/ui-bits";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/brain")({
  head: () => pageHead("Company Brain", "Company Brain workspace for Production X."),
  component: Page,
});

function Page() {
  return (
    <>
      <PageHeader eyebrow="Production X" title="Company Brain" />
      <EmptyState icon={Construction} title="Not built yet" description="This page is reserved and will be completed in a later step." />
    </>
  );
}
