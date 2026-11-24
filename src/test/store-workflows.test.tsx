import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { actions, resetDemoData, useAppState } from "@/lib/store/store";

function ApprovalSnapshot({ id }: { id: string }) {
  const approval = useAppState((state) => state.approvals.find((item) => item.id === id));
  return <output data-testid="approval-state">{approval?.state}:{approval?.note ?? ""}</output>;
}

function TaskSnapshot() {
  const task = useAppState((state) => state.tasks.find((item) => item.id === "tk_1"));
  return <output data-testid="task-state">{task?.status ?? "missing"}</output>;
}

describe("demo workflow actions", () => {
  beforeEach(() => resetDemoData());
  afterEach(() => {
    cleanup();
    resetDemoData();
  });

  it("records an approval", () => {
    render(<ApprovalSnapshot id="ap_1" />);
    act(() => actions.decide("ap_1", "approved"));
    expect(screen.getByTestId("approval-state")).toHaveTextContent("approved:");
  });

  it("records a rejection", () => {
    render(<ApprovalSnapshot id="ap_1" />);
    act(() => actions.decide("ap_1", "rejected"));
    expect(screen.getByTestId("approval-state")).toHaveTextContent("rejected:");
  });

  it("stores reviewer feedback when changes are requested", () => {
    render(<ApprovalSnapshot id="ap_1" />);
    act(() => actions.decide("ap_1", "changes_requested", "Please revise the rate card."));
    expect(screen.getByTestId("approval-state")).toHaveTextContent("changes_requested:Please revise the rate card.");
  });

  it("updates a task status", () => {
    render(<TaskSnapshot />);
    act(() => actions.update("tasks", "tk_1", { status: "blocked" }));
    expect(screen.getByTestId("task-state")).toHaveTextContent("blocked");
  });
});