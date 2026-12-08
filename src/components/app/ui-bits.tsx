import type { ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConnectionMode } from "@/lib/config";

export const pillVariants = cva("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap", {
  variants: {
    tone: {
      neutral: "border-border bg-muted text-muted-foreground",
      success: "border-success/30 bg-success/10 text-success",
      warning: "border-warning/30 bg-warning/10 text-warning",
      danger: "border-destructive/30 bg-destructive/10 text-destructive",
      info: "border-info/30 bg-info/10 text-info",
      demo: "border-demo/30 bg-demo/10 text-demo",
      primary: "border-primary/30 bg-primary/10 text-primary",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Pill({ tone, children, dot, className }: VariantProps<typeof pillVariants> & { children: ReactNode; dot?: boolean; className?: string }) {
  return <span className={cn(pillVariants({ tone }), className)}>{dot && <span className="size-1.5 rounded-full bg-current" />}{children}</span>;
}

const TONES: Record<string, VariantProps<typeof pillVariants>["tone"]> = {
  active: "success", idle: "info", paused: "warning", draft: "neutral",
  lead: "info", churned: "danger",
  planning: "neutral", in_progress: "info", review: "warning", done: "success",
  todo: "neutral", blocked: "danger", queued_for_local_worker: "warning",
  pending: "warning", approved: "success", rejected: "danger", changes_requested: "info",
  succeeded: "success", failed: "danger", awaiting_approval: "warning", running: "info",
  unread: "primary", triaged: "info", replied: "success", archived: "neutral",
  high: "danger", medium: "warning", low: "neutral",
};
export function StatusPill({ value }: { value: string }) {
  return <Pill tone={TONES[value] ?? "neutral"} dot>{value.replace(/_/g, " ")}</Pill>;
}

const MODE_LABELS: Record<ConnectionMode, { text: string; tone: VariantProps<typeof pillVariants>["tone"] }> = {
  connected: { text: "Connected", tone: "success" },
  local: { text: "Local", tone: "info" },
  cloud: { text: "Cloud", tone: "primary" },
  standby: { text: "Standby", tone: "neutral" },
  demo: { text: "Local", tone: "info" },
};

export function ModeBadge({ mode, label }: { mode: ConnectionMode; label?: string }) {
  const cfg = MODE_LABELS[mode] ?? MODE_LABELS.standby;
  return <Pill tone={cfg.tone} dot>{label ? `${label}: ` : ""}{cfg.text}</Pill>;
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-6 py-14 text-center">
      <div className="mb-3 flex size-10 items-center justify-center rounded-md border border-border bg-muted"><Icon className="size-5 text-muted-foreground" /></div>
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("panel", className)}>
      {title && (
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium text-foreground">{title}</h2>{action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Kpi({ label, value, hint, icon: Icon }: { label: string; value: ReactNode; hint?: ReactNode; icon: LucideIcon }) {
  return (
    <div className="panel p-4">
      <div className="flex items-center justify-between"><span className="eyebrow">{label}</span><Icon className="size-4 text-muted-foreground" /></div>
      <div className="mt-3 font-mono text-2xl font-medium text-foreground">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
export const fmtTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
export const eur = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
