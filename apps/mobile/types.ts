import type {
	Balance,
	ContributionDay,
	HealthHistory,
	PlaceMap,
	Quotas,
	Spending,
	Status,
	Weather,
} from "my-status-ui";
import type { SyncResult } from "phone-sync";

export type SyncState = SyncResult | "syncing";

export type Preset = "eating" | "out" | "studying" | "resting";

export type NoticeSpan = "hour" | "today" | "always";

/** What the page shows. A part is null until it is loaded and while it is hidden. */
export type PageParts = {
	status: Status | null;
	map: PlaceMap | null;
	weather: Weather | null;
	health: HealthHistory | null;
	purchases: Spending | null;
	contributions: ContributionDay[] | null;
	quotas: Quotas | null;
	balance: Balance[] | null;
};

export interface Refetchable {
	refetch: () => void;
}
