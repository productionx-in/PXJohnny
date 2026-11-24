import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckSquare, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, fmtDate, ModeBadge, PageHeader, StatusPill } from "@/components/app/ui-bits";
import { FormDialog, type Field } from "@/components/app/FormDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Task } from "@/lib/domain/types";
import { actions, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/tasks")({
  head: () => pageHead("Tasks", "Create, assign and update Production X delivery tasks."),
  component: TasksPage,
});

const statuses = ["todo", "in_progress", "blocked", "done"] as const;
const priorities = ["low", "medium", "high"] as const;

function TasksPage() {
  const tasks = useScoped("tasks");
  const projects = useScoped("projects");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const list = useMemo(() => tasks.filter((task) =>
    (status === "all" || task.status === status) &&
    `${task.title} ${task.assignee} ${projects.find((project) => project.id === task.projectId)?.name ?? ""}`.toLowerCase().includes(query.toLowerCase())
  ), [tasks, projects, query, status]);

  const fields: Field[] = [
    { name: "title", label: "Task title", required: true },
    { name: "projectId", label: "Project", type: "select", required: true, options: projects.map((project) => ({ value: project.id, label: project.name })) },
    { name: "assignee", label: "Assignee" },
    { name: "status", label: "Status", type: "select", required: true, options: statuses.map((value) => ({ value, label: value.replace("_", " ") })) },
    { name: "priority", label: "Priority", type: "select", required: true, options: priorities.map((value) => ({ value, label: value })) },
    { name: "dueDate", label: "Due date", type: "date", required: true },
  ];

  const saveTask = (values: Record<string, string>) => {
    const task = { title: values["title"] ?? "", projectId: values["projectId"] ?? "", assignee: values["assignee"] ?? "", status: (values["status"] ?? "todo") as Task["status"], priority: (values["priority"] ?? "medium") as Task["priority"], dueDate: values["dueDate"] ?? "" };
    if (editing) {
      actions.update("tasks", editing.id, task, `Updated task ${task.title}`);
      toast.success("Task updated");
    } else {
      actions.create("tasks", task, `task ${task.title}`);
      toast.success("Task added");
    }
    setEditing(null);
  };

  const changeStatus = (task: Task, next: string) => {
    actions.update("tasks", task.id, { status: next as Task["status"] }, `Changed task status: ${task.title}`);
    toast.success(`Task marked ${next.replace("_", " ")}`);
  };

  return (
    <>
      <PageHeader eyebrow="Delivery" title="Tasks" description="Assign work, track blockers and move delivery forward." actions={<><ModeBadge mode="demo" label="Records" /><Button size="sm" onClick={() => { setEditing(null); setOpen(true); }} disabled={projects.length === 0}><Plus className="size-4" />Add task</Button></>} />
      <div className="mb-4 flex flex-wrap gap-2"><div className="relative min-w-56 flex-1"><Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" /><Input aria-label="Search tasks" placeholder="Search tasks, projects or assignees…" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-8" /></div><Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Filter tasks by status" className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{statuses.map((item) => <SelectItem key={item} value={item}>{item.replace("_", " ")}</SelectItem>)}</SelectContent></Select></div>
      {list.length === 0 ? <EmptyState icon={CheckSquare} title="No tasks found" description={projects.length === 0 ? "Add a project before creating a task." : query || status !== "all" ? "Try another search or status filter." : "Create the first task for this workspace."} action={!query && status === "all" && projects.length > 0 ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Add task</Button> : undefined} /> : (
        <div className="overflow-x-auto rounded-md border border-border"><Table><TableHeader><TableRow><TableHead>Task</TableHead><TableHead>Project</TableHead><TableHead>Assignee</TableHead><TableHead>Priority</TableHead><TableHead>Due</TableHead><TableHead>Status</TableHead><TableHead className="w-20 text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{list.map((task) => (
          <TableRow key={task.id}><TableCell className="min-w-48 font-medium text-foreground">{task.title}</TableCell><TableCell>{projects.find((project) => project.id === task.projectId)?.name ?? "Unknown project"}</TableCell><TableCell>{task.assignee || "Unassigned"}</TableCell><TableCell><StatusPill value={task.priority} /></TableCell><TableCell>{fmtDate(task.dueDate)}</TableCell><TableCell><Select value={task.status} onValueChange={(value) => changeStatus(task, value)}><SelectTrigger aria-label={`Status for ${task.title}`} className="h-8 w-36"><SelectValue /></SelectTrigger><SelectContent>{statuses.map((item) => <SelectItem key={item} value={item}>{item.replace("_", " ")}</SelectItem>)}</SelectContent></Select></TableCell><TableCell><div className="flex justify-end gap-1"><Button size="icon" variant="ghost" aria-label={`Edit ${task.title}`} title="Edit task" onClick={() => { setEditing(task); setOpen(true); }}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Delete ${task.title}`} title="Delete task" onClick={() => setDeleting(task)}><Trash2 className="size-4" /></Button></div></TableCell></TableRow>
        ))}</TableBody></Table></div>
      )}
      <FormDialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }} title={editing ? "Edit task" : "Add task"} description="Task changes are saved in this browser in demo mode." fields={fields} initial={editing ? { title: editing.title, projectId: editing.projectId, assignee: editing.assignee, status: editing.status, priority: editing.priority, dueDate: editing.dueDate } : { title: "", projectId: projects[0]?.id ?? "", assignee: "", status: "todo", priority: "medium", dueDate: "" }} onSubmit={saveTask} submitLabel={editing ? "Save changes" : "Add task"} />
      <AlertDialog open={Boolean(deleting)} onOpenChange={(next) => { if (!next) setDeleting(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete task?</AlertDialogTitle><AlertDialogDescription>This permanently removes {deleting?.title ?? "this task"} from the local workspace.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (deleting) { actions.remove("tasks", deleting.id, `task ${deleting.title}`); toast.success("Task deleted"); } setDeleting(null); }}>Delete task</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}