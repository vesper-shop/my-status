import type { HealthSeries } from "./health";
import type { IconName } from "./icon";
import type { PresenceProjection, Quota, Quotas, Spending } from "./protocol";

/** `pending` is today while it can still reach its goal. */
export type StatusLevel = "ok" | "low" | "pending" | "none";

export type StatusDay = { date: string; level: StatusLevel; value: string };

export type StatusGoal = {
	name: string;
	icon: IconName;
	goal: string;
	met: string;
	latest: StatusDay;
	days: StatusDay[];
};

export type StatusSignal = { name: string; level: StatusLevel; value: string };

export type StatusSource = {
	presence: PresenceProjection | null;
	measured: HealthSeries[];
	spending: Spending | null;
	quotas: Quotas | null;
};

export type QuotaService = { name: string; quotas: Quota[] | null };

export type LoadLabel = { name: string; value: string; percent: number };
