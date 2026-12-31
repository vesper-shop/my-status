import { t } from "nsh/i18n";
import { healthValue } from "../health/series";
import { quotaServices } from "../services/quotas";
import { dayLabel, daysUntil, localDate, missing, recentDays } from "../shared/format";
import type {
	HealthMetric,
	HealthSeries,
	IconName,
	QuotaService,
	Spending,
	StatusDay,
	StatusGoal,
	StatusLevel,
	StatusSignal,
	StatusSource,
} from "../types";

// What the server answers, up to the last complete day.
const PURCHASE_DAYS = 31;
const LOW_QUOTA = 10;
const MOST_PURCHASES = 5;

const icons: Record<HealthMetric, IconName> = {
	asleepMinutes: "sleep",
	stepCount: "steps",
	appleExerciseMinutes: "exercise",
};

export function statusGoals({ measured, spending }: StatusSource, count: number): StatusGoal[] {
	return [
		...measured.map((series) => healthGoal(series, count)),
		...(spending === null ? [] : [purchaseGoal(spending, count)]),
	];
}

function goalOf(name: string, icon: IconName, goal: string, days: StatusDay[]): StatusGoal {
	const count = (level: StatusLevel) => days.filter((day) => day.level === level).length;
	const known = days.filter(({ level }) => level !== "none");
	const [today] = days.slice(-1);
	const [latest] = known.length === 0 ? [today] : known.slice(-1);
	return { name, icon, goal, met: `${count("ok")}/${count("ok") + count("low")}`, latest, days };
}

function healthGoal({ kind, days }: HealthSeries, count: number): StatusGoal {
	const today = localDate(Date.now());
	const levelOf = (date: string, value: number | null): StatusLevel => {
		if (value === null) return "none";
		if (value >= kind.goal) return "ok";
		return date === today ? "pending" : "low";
	};
	return goalOf(
		t(`status.health.${kind.metric}`),
		icons[kind.metric],
		`≥ ${kind.valueLabel(kind.goal)}`,
		days
			.slice(-count)
			.map(({ date, value }) => ({ date, level: levelOf(date, value), value: healthValue(kind, value) })),
	);
}

function purchaseGoal({ date: last, days }: Spending, shown: number): StatusGoal {
	const counts = new Map(
		days.map(({ date, categories }) => [date, categories.reduce((sum, { count }) => sum + count, 0)]),
	);
	const [first] = daysUntil(last, PURCHASE_DAYS);
	return goalOf(
		t("status.spending.title"),
		"purchases",
		`≤ ${t("status.spending.count", { count: MOST_PURCHASES })}`,
		recentDays(shown).map((date) => {
			if (date < first || date > last) return { date, level: "none", value: missing };
			const known = counts.get(date);
			const count = known === undefined ? 0 : known;
			return {
				date,
				level: count > MOST_PURCHASES ? "low" : "ok",
				value: t("status.spending.count", { count }),
			};
		}),
	);
}

export function statusSignals({ presence, measured, quotas }: StatusSource): StatusSignal[] {
	return [
		{
			name: t("status.table.computer"),
			level: presence === null ? "none" : "ok",
			value: t(presence === null ? "status.table.offline" : "status.table.online"),
		},
		...phoneSignals(measured),
		...(quotas === null ? [] : quotaServices(quotas).flatMap(quotaSignals)),
	];
}

function phoneSignals(measured: HealthSeries[]): StatusSignal[] {
	const [yesterday] = recentDays(2);
	const [latest] = measured
		.flatMap(({ days }) => days.filter(({ value }) => value !== null).map(({ date }) => date))
		.sort((a, b) => b.localeCompare(a));
	if (latest === undefined) return [];
	return [
		{
			name: t("status.table.phone"),
			level: latest < yesterday ? "low" : "ok",
			value: t("status.table.synced", { date: dayLabel(latest) }),
		},
	];
}

function quotaSignals({ name, quotas }: QuotaService): StatusSignal[] {
	if (quotas === null || quotas.length === 0) return [];
	const least = Math.min(...quotas.map(({ percentLeft }) => percentLeft));
	return [
		{ name, level: least <= LOW_QUOTA ? "low" : "ok", value: t("status.table.left", { percent: least }) },
	];
}
