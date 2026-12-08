import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckSquare, Cpu, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, fmtDate, ModeBadge, PageHeader, Pill, StatusPill } from "@/components/app/ui-bits";
import { FormDialog, type Field } from "@/components/app/FormDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Task } from "@/lib/domain/types";
import { actions, refreshWorkspaceFromDb, useAppState, useScoped } from "@/lib/store/store";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/tasks")({
  head: () => pageHead("Tasks", "Create, assign, queue for local worker, and update Production X delivery tasks."),
  component: TasksPage,
});

const statuses = ["todo", "in_progress", "blocked", "queued_for_local_worker", "done"] as const;
const priorities = ["low", "medium", "high"] as const;
const targets = ["cloud", "local_worker"] as const;

function TasksPage() {
  const tasks = useScoped("tasks");
  const projects = useScoped("projects");
  const dbDriver = useAppState((s) => s.dbDriver);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const list = useMemo(() => tasks.filter((task) =>
    (status === "all" || task.status === status) &&
    `${task.title} ${task.assignee} ${projects.find((project) => project.id === task.projectId)?.name ?? ""}`.toLowerCase().includes(query.toLowerCase())
  ), [tasks, projects, query, status]);

  const fields: Field[] = [
    { name: "title", label: "Task title", required: true },
    { name: "projectId", label: "Project", type: "select", required: true, options: projects.map((project) => ({ value: project.id, label: project.name })) },
    { name: "assignee", label: "Assignee" },
    { name: "executionTarget", label: "Execution target", type: "select", required: true, options: [{ value: "cloud", label: "Cloud / Standard" }, { value: "local_worker", label: "Local Worker (Claude CLI / FFmpeg)" }] },
    { name: "prompt", label: "Worker prompt / instructions (optional)" },
    { name: "status", label: "Status", type: "select", required: true, options: statuses.map((value) => ({ value, label: value.replace(/_/g, " ") })) },
    { name: "priority", label: "Priority", type: "select", required: true, options: priorities.map((value) => ({ value, label: value })) },
    { name: "dueDate", label: "Due date", type: "date", required: true },
  ];

  const saveTask = (values: Record<string, string>) => {
    const title = values["title"] ?? "";
    const promptVal = values["prompt"]?.trim() ?? "";
    const needsOmniBridge = /omnibridge|blender|3d|render|sandbox|docker/i.test(`${title} ${promptVal}`);
    const executionTarget = (needsOmniBridge ? "local_worker" : values["executionTarget"] ?? "cloud") as Task["executionTarget"];
    const requestedStatus = (values["status"] ?? "todo") as Task["status"];
    const finalStatus = executionTarget === "local_worker" && requestedStatus === "todo" ? "queued_for_local_worker" : requestedStatus;
    const task = {
      title,
      projectId: values["projectId"] ?? "",
      assignee: values["assignee"] ?? "",
      status: finalStatus,
      priority: (values["priority"] ?? "medium") as Task["priority"],
      dueDate: values["dueDate"] ?? "",
      executionTarget,
      ...(needsOmniBridge ? { requiredTools: ["omnibridge"] } : {}),
      ...(promptVal ? { prompt: promptVal } : {}),
    };
    if (editing) {
      actions.update("tasks", editing.id, task, `Updated task ${task.title}`);
      toast.success("Task updated");
    } else {
      actions.create("tasks", task, `task ${task.title}`);
      toast.success(finalStatus === "queued_for_local_worker" ? "Task queued for local worker" : "Task added");
    }
    setEditing(null);
  };

  const changeStatus = (task: Task, next: string) => {
    actions.update("tasks", task.id, { status: next as Task["status"] }, `Changed task status: ${task.title}`);
    toast.success(`Task marked ${next.replace(/_/g, " ")}`);
  };

  const queueForLocalWorker = (task: Task) => {
    actions.update(
      "tasks",
      task.id,
      { status: "queued_for_local_worker", executionTarget: "local_worker" },
      `Queued "${task.title}" for local worker`,
    );
    toast.success("Queued for local worker (npm run worker)");
  };

  const refresh = async () => {
    setRefreshing(true);
    await refreshWorkspaceFromDb();
    setRefreshing(false);
    toast.success("Synced from database");
  };

  return (
    <>
      <PageHeader
        eyebrow="Delivery"
        title="Tasks"
        description="Assign work, queue heavy media/CLI jobs for your local worker, and track delivery."
        actions={
          <>
            <ModeBadge mode={dbDriver === "postgres" ? "cloud" : "local"} label={dbDriver === "postgres" ? "Postgres" : "SQLite"} />
            <Button size="sm" variant="outline" onClick={() => void refresh()} disabled={refreshing}>
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
              Sync
            </Button>
            <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }} disabled={projects.length === 0}>
              <Plus className="size-4" />
              Add task
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input aria-label="Search tasks" placeholder="Search tasks, projects or assignees…" value={query} onChange={(event) => setQuery(event.target.value)} className="pl-8" />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Filter tasks by status" className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {statuses.map((item) => <SelectItem key={item} value={item}>{item.replace(/_/g, " ")}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {list.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks found"
          description={projects.length === 0 ? "Add a project before creating a task." : query || status !== "all" ? "Try another search or status filter." : "Create the first task for this workspace."}
          action={!query && status === "all" && projects.length > 0 ? <Button size="sm" onClick={() => setOpen(true)}><Plus className="size-4" />Add task</Button> : undefined}
        />
      ) : (
        <div className="overflow-x-auto rounded-md border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Task</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Due</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((task) => (
                <TableRow key={task.id}>
                  <TableCell className="min-w-48">
                    <div className="font-medium text-foreground">{task.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {task.executionTarget === "local_worker" && <Pill tone="info">local_worker</Pill>}
                      {task.requiredTools?.map((tool) => (
                        <Pill key={tool} tone="primary" className="font-mono">{tool}</Pill>
                      ))}
                    </div>
                    {task.workerOutput && (
                      <p className="mt-1 max-w-md truncate text-xs text-muted-foreground" title={task.workerOutput}>
                        Output: {task.workerOutput}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{projects.find((project) => project.id === task.projectId)?.name ?? "Unknown project"}</TableCell>
                  <TableCell>{task.assignee || "Unassigned"}</TableCell>
                  <TableCell><StatusPill value={task.priority} /></TableCell>
                  <TableCell>{fmtDate(task.dueDate)}</TableCell>
                  <TableCell>
                    <Select value={task.status} onValueChange={(value) => changeStatus(task, value)}>
                      <SelectTrigger aria-label={`Status for ${task.title}`} className="h-8 w-44"><SelectValue /></SelectTrigger>
                      <SelectContent>{statuses.map((item) => <SelectItem key={item} value={item}>{item.replace(/_/g, " ")}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {task.status !== "queued_for_local_worker" && task.status !== "done" && (
                        <Button size="icon" variant="ghost" aria-label={`Queue ${task.title} for local worker`} title="Queue for local worker" onClick={() => queueForLocalWorker(task)}>
                          <Cpu className="size-4" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" aria-label={`Edit ${task.title}`} title="Edit task" onClick={() => { setEditing(task); setOpen(true); }}><Pencil className="size-4" /></Button>
                      <Button size="icon" variant="ghost" aria-label={`Delete ${task.title}`} title="Delete task" onClick={() => setDeleting(task)}><Trash2 className="size-4" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <FormDialog
        open={open}
        onOpenChange={(next) => { setOpen(next); if (!next) setEditing(null); }}
        title={editing ? "Edit task" : "Add task"}
        description="Tasks persist in your active database (SQLite locally or Postgres in cloud)."
        fields={fields}
        initial={
          editing
            ? {
                title: editing.title,
                projectId: editing.projectId,
                assignee: editing.assignee,
                executionTarget: editing.executionTarget ?? targets[0],
                prompt: editing.prompt ?? "",
                status: editing.status,
                priority: editing.priority,
                dueDate: editing.dueDate,
              }
            : {
                title: "",
                projectId: projects[0]?.id ?? "",
                assignee: "",
                executionTarget: "cloud",
                prompt: "",
                status: "todo",
                priority: "medium",
                dueDate: "",
              }
        }
        onSubmit={saveTask}
        submitLabel={editing ? "Save changes" : "Add task"}
      />
      <AlertDialog open={Boolean(deleting)} onOpenChange={(next) => { if (!next) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes {deleting?.title ?? "this task"} from the workspace.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (deleting) { actions.remove("tasks", deleting.id, `task ${deleting.title}`); toast.success("Task deleted"); } setDeleting(null); }}>
              Delete task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
