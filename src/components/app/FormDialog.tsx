import { useEffect, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type Field = { name: string; label: string; type?: "text" | "textarea" | "number" | "date" | "email" | "select"; options?: { value: string; label: string }[]; required?: boolean };
type Values = Record<string, string>;

export function FormDialog({ open, onOpenChange, title, description, fields, initial, onSubmit, submitLabel = "Save" }: {
  open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: ReactNode; fields: Field[]; initial: Values; onSubmit: (v: Values) => void; submitLabel?: string;
}) {
  const [v, setV] = useState<Values>(initial);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (open) { setV(initial); setErr(null); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = fields.find((f) => f.required && !v[f.name]?.trim());
    if (missing) return setErr(`${missing.label} is required`);
    onSubmit(v); onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader><DialogTitle>{title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
          <div className="grid gap-3">
            {fields.map((f) => (
              <div key={f.name} className="grid gap-1.5">
                <Label htmlFor={f.name}>{f.label}{f.required && " *"}</Label>
                {f.type === "textarea" ? (
                  <Textarea id={f.name} rows={4} value={v[f.name] ?? ""} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
                ) : f.type === "select" ? (
                  <Select value={v[f.name] ?? ""} onValueChange={(x) => setV({ ...v, [f.name]: x })}>
                    <SelectTrigger id={f.name}><SelectValue placeholder="Select…" /></SelectTrigger>
                    <SelectContent>{f.options?.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
                  </Select>
                ) : (
                  <Input id={f.name} type={f.type ?? "text"} value={v[f.name] ?? ""} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
                )}
              </div>
            ))}
          </div>
          {err && <p className="text-sm text-destructive">{err}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
