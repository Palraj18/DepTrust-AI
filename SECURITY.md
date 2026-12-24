# Security Policy

DepTrust AI is a research-oriented dependency-analysis project, not a substitute for a complete secure development or incident-response process. Its findings may be incomplete or stale, and an empty result is not proof that a package is safe.

## Reporting a vulnerability

Please do not publish exploit details, credentials, private package names, user reports, or unpatched vulnerability information in a public issue or pull request.

Use GitHub's **Report a vulnerability** option for this repository if private vulnerability reporting is enabled. Otherwise, contact the maintainer privately through the repository owner's GitHub profile and ask for a secure reporting channel before sending technical details. If no private channel is available, provide only a high-level, non-sensitive description publicly and request a private follow-up.

Include the affected component/version, impact, prerequisites, a minimal safe reproduction, and any suggested mitigation. Redact access tokens, API keys, personal information, and customer data.

There is currently no published response-time guarantee or supported-version matrix. The maintainer will acknowledge and coordinate reports as capacity allows. Please do not assume a report is being handled until you receive a private response.

## Handling credentials

- Do not include secrets in issues, logs, screenshots, environment examples, or test reports.
- Treat every `VITE_` value as public browser data. Backend-only Supabase keys and metrics tokens must remain server-side.
- If a credential is exposed, revoke/rotate it with its issuer immediately. Removing a value from the working tree does not remove it from Git history or repository clones.
- Do not rewrite public Git history or force-push to remove a suspected exposure without the repository owner's approval and a coordinated response plan.

## Scope and limitations

The application makes bounded static inspections and external registry/advisory requests. It does not install or execute packages. Package registry presence, advisory coverage, heuristic review, and experimental ML outputs are distinct evidence types; none constitutes a security guarantee. Reports can disclose dependency names to public registries and OSV.

The security posture of deployment providers, Supabase tenant configuration, third-party services, and user-provided credentials is outside the assurance provided by this project.
