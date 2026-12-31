import type { ClockCityName } from "./clock";
import type { HealthMetric, HealthRangeName } from "./health";
import type { AppCategory, Category, QuotaPeriod, SleepStage, Sky } from "./protocol";
import type { ReceiptPeriod } from "./receipt";
import type { SpendingGroupName } from "./spending";
import type { StatusLevel } from "./status";

export type Language = "en" | "ja" | "zh";

export type TextValue = string | number;

export type TextKey =
	| `status.app.${AppCategory}`
	| `status.day.${"today" | "yesterday"}`
	| `status.health.${HealthMetric | "heartRate" | "title" | "trends" | "latest" | "week" | "change" | "daily" | "range"}`
	| `status.health.range.${HealthRangeName}`
	| `status.presence.${"away" | "using" | "playing" | "paused"}`
	| `status.table.${StatusLevel | "title" | "goal" | "met" | "online" | "offline" | "computer" | "phone"}`
	| `status.calendar.${"title" | "previous" | "next"}`
	| `status.sleep.${SleepStage | "title" | "average" | "start"}`
	| `status.load.${"memory" | "disk"}`
	| "status.place.near"
	| `status.weather.${"title" | "feels" | "range" | "humidity" | "wind"}`
	| `status.weather.sky.${Sky}`
	| `status.${"contributions" | "memos" | "moment"}.title`
	| `status.clock.${ClockCityName}`
	| "status.notice"
	| `status.quotas.${QuotaPeriod | "title" | "missing"}`
	| "status.rates.title"
	| `status.spending.${"title" | "groups" | "none" | "daily" | "share" | "total"}`
	| `status.spending.category.${Category}`
	| `status.spending.group.${SpendingGroupName}`
	| `status.receipt.${ReceiptPeriod | "title" | "period" | "now" | "sleep" | "night" | "busiest" | "thanks" | "close" | "copy" | "failed"}`;

export type PlainTexts = Record<TextKey, Record<never, never>>;
