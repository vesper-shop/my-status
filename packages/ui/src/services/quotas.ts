import type { Quotas, QuotaService } from "../types";

export const quotaServices = (quotas: Quotas): QuotaService[] => [
	{ name: "Claude", quotas: quotas.claude },
	{ name: "Codex", quotas: quotas.codex },
	{ name: "Grok", quotas: quotas.grok },
	{ name: "OpenCode Go", quotas: quotas.opencodeGo },
	{ name: "Command Code", quotas: quotas.commandCode },
];
