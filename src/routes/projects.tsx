import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FolderKanban, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, fmtDate, ModeBadge, PageHeader, StatusPill, eur } from "@/components/app/ui-bits";
import { FormDialog, type Field } from "@/components/app/FormDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Project } from "@/lib/domain/types";
import { actions, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/projects")({
  head: () => pageHead("Projects", "Track Production X client projects, budgets, status and delivery dates."),
  component: ProjectsPage,
});

const statuses = ["planning", "in_progress", "review", "done"] as const;

function ProjectsPage() {
  const projects = useScoped("projects");
  const clients = useScoped("clients");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const list = useMemo(() => projects.filter((project) =>
    (status === "all" || project.status === status) &&
    `${project.name} ${clients.find((client) => client.id === project.clientId)?.name ?? ""}`.toLowerCase().includes(query.toLowerCase())
  ), [projects, clients, query, status]);

  const fields: Field[] = [
    { name: "name", label: "Project name", required: true },
    { name: "clientId", label: "Client", type: "select", required: true, options: clients.map((client) => ({ value: client.id, label: client.name })) },
    { name: "status", label: "Status", type: "select", required: true, options: statuses.map((value) => ({ value, label: value.replace("_", " ") })) },
    { name: "budgetEur", label: "Budget (€)", type: "number", required: true },
    { name: "dueDate", label: "Due date", type: "date", required: true },
  ];

  const saveProject = (values: Record<string, string>) => {
    const project = { name: values["name"] ?? "", clientId: values["clientId"] ?? "", status: (values["status"] ?? "planning") as Project["status"], budgetEur: Number(values["budgetEur"]) || 0, dueDate: values["dueDate"] ?? "" };
    if (editing) {
      actions.update("projects", editing.id, project, `Updated project ${project.name}`);
      toast.success("Project updated");
    } else {
      actions.create("projects", project, `project ${project.name}`);
      toast.success("Project added");
    }
    setEditing(null);
  };

  return (
    <>
      <PageHeader eyebrow="Delivery" title="Projects" description="Plan client work, keep budgets visible and follow delivery status." actions={<><ModeBadge mode="local" label="Synced" /><Button size="sm" onClick={() => { setEditing(null); setOpen(true); }} disabled={clients.length === 0}><Plus className="size-4" />Add project</Button></>} />
      <div className="mb-4 flex flex-wrap gap-2"><div className="relative min-w-56 flex-1"><Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" /><Input aria-label="Search projects" placeholder="Search projects or clients…" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-8" /></div><Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filter projects by status" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{statuses.map((item) => <SelectItem key={item} value={item}>{item.replace("_", " ")}</SelectItem>)}</SelectContent></Select></div>
      {list.length === 0 ? <EmptyState icon={FolderKanban} title="No projects found" description={clients.length === 0 ? "Add a client before creating a project." : query || status !== "all" ? "Try another search or status filter." : "Create a project to start tracking delivery."} action={!query && status === "all" && clients.length > 0 ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Add project</Button> : undefined} /> : (
        <div className="overflow-x-auto rounded-md border border-border"><Table><TableHeader><TableRow><TableHead>Project</TableHead><TableHead>Client</TableHead><TableHead>Status</TableHead><TableHead>Budget</TableHead><TableHead>Due date</TableHead><TableHead className="w-20 text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{list.map((project) => (
          <TableRow key={project.id}><TableCell className="font-medium text-foreground">{project.name}</TableCell><TableCell>{clients.find((client) => client.id === project.clientId)?.name ?? "Unknown client"}</TableCell><TableCell><StatusPill value={project.status} /></TableCell><TableCell className="font-mono text-xs">{eur(project.budgetEur)}</TableCell><TableCell>{fmtDate(project.dueDate)}</TableCell><TableCell><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${project.name}`} title="Edit project" onClick={() => { setEditing(project); setOpen(true); }}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${project.name}`} title="Delete project" onClick={() => setDeleting(project)}><Trash2 className="size-4" /></Button></div></TableCell></TableRow>
        ))}</TableBody></Table></div>
      )}
      <FormDialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }} title={editing ? "Edit project" : "Add project"} description="Project changes persist in your active database (SQLite locally or Postgres in cloud)." fields={fields} initial={editing ? { name: editing.name, clientId: editing.clientId, status: editing.status, budgetEur: String(editing.budgetEur), dueDate: editing.dueDate } : { name: "", clientId: clients[0]?.id ?? "", status: "planning", budgetEur: "0", dueDate: "" }} onSubmit={saveProject} submitLabel={editing ? "Save changes" : "Add project"} />
      <AlertDialog open={Boolean(deleting)} onOpenChange={(next) => { if (!next) setDeleting(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete project?</AlertDialogTitle><AlertDialogDescription>This removes {deleting?.name ?? "this project"}. Its tasks remain in the workspace and will no longer have a matching project.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (deleting) { actions.remove("projects", deleting.id, `project ${deleting.name}`); toast.success("Project deleted"); } setDeleting(null); }}>Delete project</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}