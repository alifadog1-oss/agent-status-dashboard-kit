# Security considerations

This repository is a local read-only reference. Do not deploy it on a public or shared network as written.

## Trust model

The local operator selects the port and optional snapshot path outside HTTP. The browser can retrieve fixed static resources and a validated status projection using GET or HEAD only. There are no remote commands, uploads, authentication tokens, arbitrary file reads via HTTP, or request-driven outbound calls. A snapshot producer is trusted to report genuine observations; schema validation cannot prove its truthfulness.

The local HTTP boundary only accepts loopback clients, exact local Host values, and same-origin or direct browser requests. It rejects other methods and unexpected request targets and does not grant CORS. Host and origin checks are defense against common browser-origin and DNS-rebinding risks but do not authenticate local applications. An untrusted local program can still read the status endpoint. A proxy can erase client provenance, so **never expose this service through one** without redesigning the authentication boundary.

Only fixed categories, enums, bounded helper counts, and timestamps belong in snapshots. Keep confidential names, free-form prompts, tokens, account identifiers, local paths and actual records out of files checked into this repository.

## Review checklist for changes

1. Verify that endpoints still reject unexpected Host, Origin, request-target, methods and unauthorized conditions before handling data.
2. Confirm all records are strict, bounded and independently distinguish actual outcomes from scheduler and device status.
3. Confirm the cached conditional response does not skip access checks and that old observations do not become current evidence.
4. Verify display strings are text, there are no unexpected dependencies, external assets, direct commands, secrets or arbitrary write paths.
5. Test fixture states, narrow and wide layouts, keyboard, touch, reduced motion, and failure behavior.
6. For remote deployments, add a real authenticated trust boundary and threat-model it separately before exposing anything.

For a potential vulnerability, avoid posting actual credentials, operational snapshots, personal details or exploitable private configuration in a public report. Prefer the maintainer's private security-reporting channel if provided. A report with a synthetic reproduction, affected revision, impact and mitigation is sufficient.
