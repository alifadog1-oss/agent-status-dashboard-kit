# Agent Status Dashboard Kit

A small, dependency-free reference application for observing agents, workstations, jobs and task evidence. It deliberately separates an online device from an active agent, a finished scheduler run from a verified output, and an error from its resolution. Built with native Node.js, HTML, CSS and JavaScript; no account, API key, database or external service required.

**This is a local-only starter, not a production remote monitoring service.** The default display uses clearly labeled synthetic data. It does not monitor real agents until you implement your own authorized producer, and it never executes work.

## Run it

Requirements: Node.js 22 or newer, a modern browser.

```sh
npm start
```

Open the loopback URL printed by the command. Use Ctrl+C to stop. No package installation is needed because there are no dependencies. Optional port, e.g. `npm start -- --port 8788`.

```sh
npm test
```

## What is included

- Responsive workstation and task cards with separately displayed device, activity, task outcome, and incident state.
- A demo with active, idle and blocked agents, a finished-but-unverified run, and an incident requiring user action.
- Fixed enums and strict, bounded input validation.
- Truthful freshness: expired device and activity observations become unknown. A historical result remains a historical report, not proof of the latest run.
- Read-only JSON status endpoint with private, no-store responses and ETags. The browser retains unchanged cards, pauses polling while hidden and backs off after an error.
- Original CSS characters, optional click-only decorative movement, reduced-motion support and a summary of confirmed helpers. The animation is not an agent event.
- Tests and a reusable [agent-oriented skill](skills/agent-status-dashboard/SKILL.md).

## Use a local snapshot

Print a synthetic example to a **new** local file, then point the app at it. The example uses the current time so observations are initially fresh; it does not contact an agent. The shell redirection shown writes the destination, so choose an unused filename.

```sh
node examples/make-snapshot.mjs > snapshot.local.json
npm start -- --snapshot snapshot.local.json
```

For actual monitoring, implement a trusted local producer that writes validated status-only data in the same shape. Write to a temporary sibling and atomically replace the selected snapshot where supported, to avoid partial reads. Provide the exact file on the command line; no browser route chooses files or changes records. The server rejects malformed, oversized or invalid files even if the previous response had a matching ETag. The browser reports failure and retains only visibly qualified previous observations.

The producer determines whether its claims have actually been verified: the dashboard checks structure and freshness, not external systems. The producer must obtain proper authorization and report only genuine observed activity and verified results. Do not connect it to raw conversations, confidential source files, account secrets or unrestricted commands.

### Data model

Schema version 1 uses three illustrative roles and three categories (defined in `src/model.mjs`). To add a role or category, update the model registry, UI labels, example and tests together. Do not pass arbitrary raw names, task descriptions, commands, links or prompts as telemetry.

| Record | Fields |
| --- | --- |
| Snapshot | `schemaVersion`, `checkedAt`, `agents`, `tasks` |
| Device | `status` = online/offline/unknown; `observedAt` |
| Activity | `status` = active/idle/blocked/complete/unknown; compatible `stage`; `task`; `helpers`; `observedAt` |
| Task | independent `execution` and `outcome`; `checkedAt`; `incident`; nullable `lastRunAt` |
| Incident | fixed `cause` and `resolution` |

Timestamps must be canonical UTC ISO-8601 with milliseconds. Unknown fields and incompatible stage, task and helper combinations are invalid. Active helpers are limited to 12 and must be zero for non-active reports. Device observation TTL is 30 min, active status TTL 15 min; task results older than 30 min are shown as historical. These defaults are intentionally small and adjustable in the model. The demo ages normally instead of simulating unverified new activity.

### Where to extend

- `src/model.mjs`: contract, validation, freshness and fixture.
- `src/provider.mjs`: operator-selected local file reader.
- `src/server.mjs`: local HTTP boundary, approved static routes, ETag projection.
- `web/`: framework-free interface and decorative client-only interaction.
- `test/`: Node test runner, model/HTTP/provider regression checks.

For event producers, use a role-scoped authenticated channel, bounded schema and monotonically ordered events; never treat a dashboard observation as authority to run commands. This starter implements an operator-selected read-only file provider, not an authenticated ingestion endpoint or actual event ordering across producer runs.

## Security boundaries and limitations

- The CLI binds IPv4 loopback only and accepts only approved Host values with matching port. Cross-origin requests are rejected. There is no CORS permission, no browser write endpoint, no public share, no third-party content.
- All static paths are explicit; status responses are normalized and contain only fixed fields. File mode reads a single operator-selected file, bounded at 64 KiB.
- CSP, no framing, no referrer and no-store headers reduce common browser exposure. These controls are defense in depth, not a substitute for authentication.
- **Loopback is not an identity boundary.** Another program or user on the same computer may access the local service if it can reach the loopback port. Do not store secrets in the snapshot. No OS-level user authentication is implemented.
- Do not expose this service through a tunnel, reverse proxy, port forward, shared host, container port mapping or public website. For a remote adaptation, implement and independently test owner authentication, per-resource authorization, producer identity, transport security, rate limits, replay protection, CSRF defenses where applicable, and owner-only assets and conditional responses. Do not rely on hidden URLs or unverifiable identity headers.
- This example stores no data beyond in-memory status and browser display. It includes no telemetry collection, event acceptance, task execution, remote access, credential storage or monitoring schedules.
- The automated checks cover data validation and HTTP behavior, not penetration testing, all real browser/device combinations, or any remote hosting design. See [SECURITY.md](SECURITY.md) and validate the deployment you actually intend to use.

## License

MIT applies to the original software and documentation in this kit. There are no bundled third-party images, media, tracked dependency packages or actual operational data.
