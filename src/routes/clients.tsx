import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ModeBadge, PageHeader, StatusPill } from "@/components/app/ui-bits";
import { FormDialog, type Field } from "@/components/app/FormDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Client } from "@/lib/domain/types";
import { actions, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/clients")({
  head: () => pageHead("Clients", "Manage Production X client relationships and their delivery status."),
  component: ClientsPage,
});

const statuses = ["lead", "active", "paused", "churned"] as const;

function ClientsPage() {
  const clients = useScoped("clients");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState<Client | null>(null);

  const list = useMemo(() => clients.filter((client) =>
    (status === "all" || client.status === status) &&
    `${client.name} ${client.industry} ${client.contact} ${client.email}`.toLowerCase().includes(query.toLowerCase())
  ), [clients, query, status]);

  const fields: Field[] = [
    { name: "name", label: "Client name", required: true },
    { name: "industry", label: "Industry", required: true },
    { name: "contact", label: "Primary contact" },
    { name: "email", label: "Email", type: "email" },
    { name: "status", label: "Status", type: "select", required: true, options: statuses.map((value) => ({ value, label: value })) },
  ];

  const saveClient = (values: Record<string, string>) => {
    const client = {
      name: values["name"] ?? "",
      industry: values["industry"] ?? "",
      contact: values["contact"] ?? "",
      email: values["email"] ?? "",
      status: (values["status"] ?? "lead") as Client["status"],
    };
    if (editing) {
      actions.update("clients", editing.id, client, `Updated client ${client.name}`);
      toast.success("Client updated");
    } else {
      actions.create("clients", client, `client ${client.name}`);
      toast.success("Client added");
    }
    setEditing(null);
  };

  return (
    <>
      <PageHeader eyebrow="Delivery" title="Clients" description="Keep client relationships and delivery context in one place." actions={<><ModeBadge mode="local" label="Synced" /><Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" />Add client</Button></>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1"><Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" /><Input aria-label="Search clients" placeholder="Search clients…" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-8" /></div>
        <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filter clients by status" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{statuses.map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select>
      </div>
      {list.length === 0 ? <EmptyState icon={Users} title="No clients found" description={query || status !== "all" ? "Try another search or status filter." : "Add a client to start organising delivery."} action={!query && status === "all" ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Add client</Button> : undefined} /> : (
        <div className="overflow-x-auto rounded-md border border-border">
          <Table>
            <TableHeader><TableRow><TableHead>Client</TableHead><TableHead>Contact</TableHead><TableHead>Email</TableHead><TableHead>Status</TableHead><TableHead className="w-20 text-right">Actions</TableHead></TableRow></TableHeader>
            <TableBody>{list.map((client) => (
              <TableRow key={client.id}>
                <TableCell><div className="font-medium text-foreground">{client.name}</div><div className="text-xs text-muted-foreground">{client.industry}</div></TableCell>
                <TableCell>{client.contact || "—"}</TableCell><TableCell className="text-muted-foreground">{client.email || "—"}</TableCell><TableCell><StatusPill value={client.status} /></TableCell>
                <TableCell><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${client.name}`} title="Edit client" onClick={() => { setEditing(client); setOpen(true); }}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${client.name}`} title="Delete client" onClick={() => setDeleting(client)}><Trash2 className="size-4" /></Button></div></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        </div>
      )}
      <FormDialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }} title={editing ? "Edit client" : "Add client"} description="Client records persist in your active database (SQLite locally or Postgres in cloud)." fields={fields} initial={editing ? { name: editing.name, industry: editing.industry, contact: editing.contact, email: editing.email, status: editing.status } : { name: "", industry: "", contact: "", email: "", status: "lead" }} onSubmit={saveClient} submitLabel={editing ? "Save changes" : "Add client"} />
      <AlertDialog open={Boolean(deleting)} onOpenChange={(next) => { if (!next) setDeleting(null); }}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete client?</AlertDialogTitle><AlertDialogDescription>This removes {deleting?.name ?? "this client"} from the local workspace. Related projects are not deleted.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (deleting) { actions.remove("clients", deleting.id, `client ${deleting.name}`); toast.success("Client deleted"); } setDeleting(null); }}>Delete client</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </>
  );
}