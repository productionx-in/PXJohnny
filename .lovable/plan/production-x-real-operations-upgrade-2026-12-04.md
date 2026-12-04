# Production X — Real Operations Upgrade

## What will change
- Add private team sign-in and a protected Production X workspace.
- Move working records and conversation history from browser-only storage into durable, company-scoped storage. Keep the existing fictional sample workspace clearly marked as demo; do not silently treat its clients, projects, or activity as real business records.
- Connect AI Command to real, streamed model responses through Lovable’s managed AI service. Agent settings will use models actually available to this workspace, with the current workspace default used when no choice is made.
- Keep CRM, email, calendar, and other external actions disabled until those services are connected and explicitly configured.
- Update Settings, status labels, and README so connected behavior and remaining demo-only areas are clear.

## Implementation steps
1. Enable Lovable Cloud and establish private access for team accounts.
2. Add authenticated, company-scoped storage and adapt the existing screens and create/edit/approval workflows to save and reload real records.
3. Add server-side AI Gateway streaming for AI Command, use each agent’s configured instructions and supported model, and save actual conversations and run results.
4. Replace placeholder connection claims in Settings and documentation; retain an explicit demo state for the sample data.
5. Run the existing workflow tests and verify signed-in data persistence plus one real model response in the preview.

## Technical details
- Preserve the project’s managed Cloud schema rule; do not hand-author database migration files.
- Keep model calls and credentials server-side, use the Gateway SDK’s typed contracts, and expose only workspace-enabled model/surface combinations.
- Enforce authenticated team membership and company scoping on stored records; preserve existing CSRF and error middleware.
- Do not claim third-party tools, automations, usage billing, or external actions are live unless separately connected and verified.
