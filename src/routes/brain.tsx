import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Brain, Search } from "lucide-react";
import { EmptyState, fmtDate, ModeBadge, PageHeader, Pill } from "@/components/app/ui-bits";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/brain")({
  head: () => pageHead("Company Brain", "Browse the demo knowledge sources and their intended agent scope."),
  component: BrainPage,
});

const sourceTypes = ["document", "playbook", "brand", "sop"] as const;

function BrainPage() {
  const sources = useScoped("knowledge");
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const list = useMemo(() => sources.filter((source) =>
    (type === "all" || source.type === type) && `${source.title} ${source.scope} ${source.type}`.toLowerCase().includes(query.toLowerCase())
  ), [sources, query, type]);

  return (
    <>
      <PageHeader eyebrow="Workforce" title="Company Brain" description="A catalogue of knowledge intended for agents. File storage and retrieval are not connected in demo mode." actions={<ModeBadge mode="demo" label="Knowledge" />} />
      <div className="mb-4 flex flex-wrap gap-2"><div className="relative min-w-56 flex-1"><Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" /><Input aria-label="Search knowledge" placeholder="Search knowledge sources…" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-8" /></div><Select value={type} onValueChange={setType}><SelectTrigger aria-label="Filter knowledge by type" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem>{sourceTypes.map((sourceType) => <SelectItem key={sourceType} value={sourceType}>{sourceType}</SelectItem>)}</SelectContent></Select></div>
      {list.length === 0 ? <EmptyState icon={Brain} title="No knowledge sources found" description={sources.length === 0 ? "Sources will appear once the workspace has knowledge records." : "Try another search or source type."} /> : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{list.map((source) => <article key={source.id} className="rounded-md border border-border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="flex size-9 items-center justify-center rounded-md border border-border bg-muted"><BookOpen className="size-4 text-primary" /></div><Pill tone="info">{source.type}</Pill></div><h2 className="mt-4 text-sm font-medium text-foreground">{source.title}</h2><p className="mt-1 text-xs text-muted-foreground">Scope · {source.scope}</p><div className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">Updated {fmtDate(source.updatedAt)}</div></article>)}</div>}
    </>
  );
}