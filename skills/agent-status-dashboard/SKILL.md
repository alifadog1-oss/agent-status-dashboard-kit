---
name: agent-status-dashboard
description: Build or audit private, status-only multi-agent dashboards with independent device, activity, scheduler, outcome and incident state; event-driven evidence, bounded typed telemetry, local-only controls, responsive interaction and cache-efficient refresh. Use for monitoring, not autonomous remote control.
---

# Agent status dashboard

Build a trustworthy view of what is happening, what finished, what failed, and what the operator needs to do. The visualization must never be an independent source of truth.

## Architecture and operating boundaries

- Preserve existing authorized scopes, integrations, data contracts, assets and schedules. Configure identifiers, roles, display labels, time zone and refresh window privately per deployment. Never bake real account details or private project data into a reusable template.
- Separate device connectivity, agent activity, scheduler execution, task output verification, and incident resolution; associate each with an observation time. An online computer is not evidence of an active agent. A finished run is not evidence of a verified output.
- Use bounded fixed enums, strict schemas, timestamp validation and checked helper counts. Report only real observed starts, stage changes, blocks, repairs, helper-count changes and verified completions. Expired activity becomes unknown, not complete. Show historical results as historical.
- Prefer event-driven producers over model polling. Authenticated producers must be authorized for the actor they report; reject stale, replayed and out-of-order updates. If a source cannot be verified, state the unknown rather than fabricating activity.
- Start with read-only monitoring and no remote execution. For local prototypes bind loopback only, reject unexpected hosts, origins and methods, avoid raw files and prompts, and remember that loopback alone does not authenticate local users. Never expose a local-only reference by tunnel or proxy. A remote version must enforce authenticated owner/resource/producer authorization before every page, asset, read, write or conditional response; use secure transport and appropriate CSRF and replay defenses. Never rely on a hidden URL.
- A user action may navigate to an approved work conversation or copy a minimal reviewable task description; it should not dispatch work directly. Do not implement unrestricted command, file, credential, conversation or prompt access. Preserve source files and explicit approvals.

## Interface and refresh

Create a responsive overview, clear attention state, workstation cards, useful status filters and details, and incident causes and next steps. Show observation time and whether the source is synthetic, producer-reported, historical or independently checked. Preserve filter context and provide obvious back navigation.

Prefer private no-store status responses with a version/ETag derived from the authorized projection; authenticate before evaluating conditional requests. Use cached private assets only where appropriate. On unchanged status retain DOM, focus and animations. Pause unnecessary polling when hidden; back off on errors. Refresh the saved view without silently launching agent work or consuming model credits.

Use a local animation state machine independent of actual status. For richer characters, separate pose transitions from world movement, use correct contact, directional gait, subtle facial expressions and stable set proportions. Clicking a character should only start decorative local motion, with reduced-motion support and keyboard access, not mutate state or invoke tools. Display helpers only when actually reported active, with generic identity if unknown. Keep decorative idle behavior visibly distinct from real work.

## Implementation and review

Use a minimal local-only reference first unless a properly authenticated host is available. Keep a schema, a producer adapter, a status projection, frontend controls and tests separately testable. If working with the accompanying reference kit, run its tests and inspect the relevant source modules; do not assume this particular implementation is installed elsewhere.

Test representative synthetic fixtures, invalid/oversized data, freshness, scheduler-versus-outcome separation, helper counts, unauthorized requests, conditional cache behavior, responsive layouts, navigation, keyboard/touch and reduced motion. Verify real published behavior only through an authorized workflow; identify untested conditions accurately. Never promise absolute security.

When packaging a shareable skill or starter, inspect the exact files. Exclude real endpoints, private URLs, paths, identifiers, logs, customer data, credentials, private prompts, production files, screenshots and branding-specific assets. Use only original or appropriately licensed material; keep installation-specific configuration separate.
