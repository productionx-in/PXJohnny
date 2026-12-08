import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useRouterState } from "@tanstack/react-router";
import { Activity, BarChart3, Bot, Brain, Briefcase, Building2, CheckSquare, ChevronsUpDown, FolderKanban, Inbox, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, Sparkles, Users, Workflow } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { COMPANIES } from "@/lib/store/seed";
import { actions, hydrateStore, useAppState } from "@/lib/store/store";
import { connection } from "@/lib/config";
import { getServerConnectionStatus } from "@/lib/services/ai.functions";
import { AuthButton } from "./AuthButton";
import { ModeBadge, Pill } from "./ui-bits";

const NAV = [
  { group: "Operate", items: [
    { to: "/", label: "Overview", icon: LayoutDashboard },
    { to: "/inbox", label: "Mail Inbox", icon: Inbox },
    { to: "/command", label: "AI Command", icon: Sparkles },
    { to: "/approvals", label: "Approvals", icon: ShieldCheck },
  ]},
  { group: "Workforce", items: [
    { to: "/agents", label: "Agents", icon: Bot },
    { to: "/departments", label: "Departments", icon: Building2 },
    { to: "/brain", label: "Company Brain", icon: Brain },
    { to: "/automations", label: "Automations", icon: Workflow },
  ]},
  { group: "Delivery", items: [
    { to: "/clients", label: "Clients", icon: Users },
    { to: "/projects", label: "Projects", icon: FolderKanban },
    { to: "/tasks", label: "Tasks", icon: CheckSquare },
  ]},
  { group: "Insight", items: [
    { to: "/analytics", label: "Analytics", icon: BarChart3 },
    { to: "/settings", label: "Settings", icon: Settings },
  ]},
] as const;

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const pending = useAppState((s) => s.approvals.filter((a) => a.companyId === s.companyId && a.state === "pending").length);
  const unreadMail = useAppState((s) => s.mails.filter((m) => m.companyId === s.companyId && m.status === "unread").length);
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
      {NAV.map((g) => (
        <div key={g.group}>
          {!collapsed && <div className="eyebrow px-2.5 pb-1.5">{g.group}</div>}
          <ul className="space-y-0.5">
            {g.items.map((it) => {
              const active = it.to === "/" ? path === "/" : path.startsWith(it.to);
              return (
                <li key={it.to}>
                  <Link to={it.to} onClick={onNavigate} title={it.label}
                    className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                      active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                      collapsed && "justify-center px-0")}>
                    <it.icon className={cn("size-4 shrink-0", active && "text-sidebar-primary")} />
                    {!collapsed && <span className="flex-1">{it.label}</span>}
                    {!collapsed && it.to === "/inbox" && unreadMail > 0 && <span className="rounded bg-primary/15 px-1.5 font-mono text-[10px] text-primary">{unreadMail}</span>}
                    {!collapsed && it.to === "/approvals" && pending > 0 && <span className="rounded bg-primary/15 px-1.5 font-mono text-[10px] text-primary">{pending}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Brand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={cn("flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4", collapsed && "justify-center px-0")}>
      <div className="flex size-7 items-center justify-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground">PX</div>
      {!collapsed && <div className="leading-tight"><div className="text-sm font-semibold text-foreground">Production X</div><div className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">AI Control Room</div></div>}
    </div>
  );
}

function CompanySwitcher() {
  const companyId = useAppState((s) => s.companyId);
  const current = COMPANIES.find((c) => c.id === companyId) ?? COMPANIES[0]!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 gap-2"><Briefcase className="size-3.5" />{current.name}<ChevronsUpDown className="size-3 opacity-60" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="eyebrow">Workspaces · INFYN Group</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {COMPANIES.map((c) => (
          <DropdownMenuItem key={c.id} disabled={c.status === "planned"} onSelect={() => actions.setCompany(c.id)}>
            <span className="flex-1">{c.name}</span>
            {c.status === "planned" ? <span className="text-xs text-muted-foreground">Coming later</span> : c.id === companyId && <span className="text-xs text-primary">Current</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const dbDriver = useAppState((s) => s.dbDriver);
  const { data: status } = useQuery({
    queryKey: ["server-connection-status"],
    queryFn: () => getServerConnectionStatus(),
    staleTime: 25_000,
    refetchInterval: 30_000,
  });
  useEffect(() => { hydrateStore(); }, []);
  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-[width] md:flex", collapsed ? "w-14" : "w-60")}>
        <Brand collapsed={collapsed} />
        <NavList collapsed={collapsed} />
        <div className="border-t border-sidebar-border p-2">
          <Button variant="ghost" size="sm" className="w-full justify-center text-muted-foreground" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">
            {collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /> <span className="ml-2">Collapse</span></>}
          </Button>
        </div>
      </aside>
      <Sheet open={mobile} onOpenChange={setMobile}>
        <SheetContent side="left" className="flex w-64 flex-col bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <Brand collapsed={false} /><NavList collapsed={false} onNavigate={() => setMobile(false)} />
        </SheetContent>
      </Sheet>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur md:px-6">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setMobile(true)} aria-label="Open menu"><Menu className="size-4" /></Button>
          <CompanySwitcher />
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex"><Activity className="size-3.5" />System</span>
            <ModeBadge mode={status?.runtimeMode ?? "local"} label="Mode" />
            <Pill tone={status?.localBridgeOnline ? "success" : "neutral"} dot>
              Local Bridge: {status?.localBridgeOnline ? "Online" : "Offline"}
            </Pill>
            <ModeBadge mode={dbDriver === "postgres" ? "cloud" : "local"} label="DB" />
            <ModeBadge mode={status?.aiMode ?? connection.ai} label="AI" />
            <Link to="/settings" className="hidden sm:block"><ModeBadge mode={status?.mail.mode ?? connection.integrations} label="Mail" /></Link>
            <AuthButton />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
