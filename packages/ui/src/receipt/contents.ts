import { t } from "nsh/i18n";
import { healthSeries, latestReading } from "../health/series";
import { stageShares } from "../health/stages";
import { activityLabel, loadLabels, songLabel } from "../now/labels";
import { quotaServices } from "../services/quotas";
import {
	clockLabel,
	dayLabel,
	durationLabel,
	homeDate,
	knownValues,
	localDate,
	meanOf,
	mondayOf,
	recentDays,
	shortDate,
	stepsLabel,
} from "../shared/format";
import { spendingCategories } from "../spending/groups";
import type {
	HealthHistory,
	HealthMetric,
	Quotas,
	Rates,
	Receipt,
	ReceiptPeriod,
	ReceiptRow,
	ReceiptSection,
	ReceiptSource,
	SleepNight,
	Spending,
} from "../types";

const STEP_DAYS = 30;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function firstDay(period: ReceiptPeriod, today: string): string {
	if (period === "day") return today;
	return period === "week" ? mondayOf(today) : `${today.slice(0, 7)}-01`;
}

export function receiptOf(period: ReceiptPeriod, source: ReceiptSource): Receipt {
	const now = Date.now();
	const today = localDate(now);
	const first = firstDay(period, today);
	const { history, spending, quotas, rates } = source;
	const sections = [nowSection(source)];
	if (history !== null)
		sections.push({
			title: t("status.health.title"),
			rows: [
				...(period === "day" ? [...heartRows(history), ...latestRows(history)] : healthRows(history, first)),
				...stageRows(nightsOf(history, period, first)),
			],
			total: null,
		});
	if (spending !== null) sections.push(purchaseSection(spending, period, first));
	if (quotas !== null) sections.push(quotaSection(quotas));
	if (rates !== null) sections.push(rateSection(rates));
	return {
		number: `${today}-${clockLabel(now)}`.replaceAll(/[-:]/g, ""),
		printed: `${today} ${clockLabel(now)}`,
		dates: first === today ? shortDate(today) : `${shortDate(first)} – ${shortDate(today)}`,
		sections: sections.filter(({ rows }) => rows.length > 0),
		steps: history === null ? [] : stepsOf(history),
		night: history === null || period !== "day" ? [] : history.nights.slice(-1).flatMap(({ spans }) => spans),
	};
}

function nowSection({ presence, notice, map }: ReceiptSource): ReceiptSection {
	const rows: ReceiptRow[] = [];
	if (notice !== null) rows.push({ name: t("status.notice"), value: notice });
	if (presence === null) rows.push({ name: "Mac mini M4", value: t("status.presence.away") });
	else {
		const { application, media, load } = presence;
		if (application !== null) rows.push({ name: application.displayName, value: activityLabel(application) });
		if (media !== null)
			rows.push({ name: t(`status.presence.${media.playback.state}`), value: songLabel(media) });
		if (load !== null) rows.push(...loadLabels(load).map(({ name, value }) => ({ name, value })));
	}
	if (map !== null && map.city !== null) rows.push({ name: t("status.place.near"), value: map.city.name });
	return { title: t("status.receipt.now"), rows, total: null };
}

// Early in the day there is no sleep and no step yet, so each reading is the latest one there is.
const latestRows = (history: HealthHistory): ReceiptRow[] =>
	healthSeries(history).map(({ kind, days }) => {
		const { value, date } = latestReading(kind, days);
		return { name: `${t(`status.health.${kind.metric}`)} ${date}`, value };
	});

const heartRows = ({ heartRate }: HealthHistory): ReceiptRow[] =>
	heartRate.slice(0, 1).map(({ start }) => ({
		name: `${t("status.health.heartRate")} ${dayLabel(homeDate(start))}`,
		value: `${Math.round(Math.min(...heartRate.map(({ minimum }) => minimum)))}–${Math.round(Math.max(...heartRate.map(({ maximum }) => maximum)))}`,
	}));

function healthRows({ days }: HealthHistory, first: string): ReceiptRow[] {
	const shown = days.filter(({ date }) => date >= first);
	const known = (metric: HealthMetric) =>
		knownValues(shown.map((day) => ({ date: day.date, value: day[metric] })));
	const [nights, steps, exercise] = [
		known("asleepMinutes"),
		known("stepCount"),
		known("appleExerciseMinutes"),
	];
	const rows: ReceiptRow[] = [];
	const night = meanOf(nights);
	if (night !== null)
		rows.push({
			name: nights.length > 1 ? t("status.receipt.sleep") : t("status.health.asleepMinutes"),
			value: durationLabel(Math.round(night)),
		});
	if (steps.length > 0) rows.push({ name: t("status.health.stepCount"), value: stepsLabel(sum(steps)) });
	if (steps.length > 1)
		rows.push({
			name: t("status.receipt.busiest"),
			value: stepsLabel(Math.max(...steps)),
		});
	if (exercise.length > 0)
		rows.push({ name: t("status.health.appleExerciseMinutes"), value: durationLabel(sum(exercise)) });
	return rows;
}

// Stages are public for two weeks, which is no whole month.
function nightsOf({ nights }: HealthHistory, period: ReceiptPeriod, first: string): SleepNight[] {
	if (period === "day") return nights.slice(-1);
	return period === "week" ? nights.filter(({ date }) => date >= first) : [];
}

const stageRows = (nights: SleepNight[]): ReceiptRow[] =>
	nights.length === 0
		? []
		: stageShares(nights).map(({ stage, minutes }) => ({
				name: `  ${t(`status.sleep.${stage}`)}`,
				value: durationLabel(minutes),
			}));

// Purchases are complete up to the day before, so the receipt of a day shows that one.
function purchaseSection(
	{ date: last, days }: Spending,
	period: ReceiptPeriod,
	first: string,
): ReceiptSection {
	const from = period === "day" ? last : first;
	const counts = days.filter(({ date }) => date >= from).flatMap(({ categories }) => categories);
	const rows = spendingCategories
		.map(({ category }) => ({
			name: t(`status.spending.category.${category}`),
			count: sum(counts.filter((item) => item.category === category).map(({ count }) => count)),
		}))
		.filter(({ count }) => count > 0);
	const title = t("status.spending.title");
	return {
		title: period === "day" ? `${title} ${dayLabel(last)}` : title,
		rows:
			rows.length === 0
				? [{ name: t("status.spending.none"), value: "0" }]
				: rows.map(({ name, count }) => ({ name, value: `x${count}` })),
		total: { name: t("status.spending.total"), value: String(sum(rows.map(({ count }) => count))) },
	};
}

const quotaSection = (quotas: Quotas): ReceiptSection => ({
	title: t("status.quotas.title"),
	rows: quotaServices(quotas).flatMap(({ name, quotas: left }) =>
		left === null
			? []
			: left.map(({ period, percentLeft }) => ({
					name: `${name} ${t(`status.quotas.${period}`)}`,
					value: `${percentLeft}%`,
				})),
	),
	total: null,
});

function rateSection({ days }: Rates): ReceiptSection {
	const { cny, usd, eur } = days[days.length - 1];
	return {
		title: t("status.rates.title"),
		rows: [
			{ name: "CNY", value: cny.toFixed(4) },
			{ name: "USD", value: usd.toFixed(4) },
			{ name: "EUR", value: eur.toFixed(4) },
		],
		total: null,
	};
}

function stepsOf({ days }: HealthHistory): number[] {
	const known = new Map(days.map(({ date, stepCount }) => [date, stepCount]));
	return recentDays(STEP_DAYS).map((date) => {
		const steps = known.get(date);
		return steps === undefined ? 0 : Number(steps);
	});
}

export function receiptText({ dates, sections }: Receipt): string {
	const lines = sections.flatMap(({ title, rows, total }) => [
		title,
		...[...rows, ...(total === null ? [] : [total])].map(({ name, value }) => `${name} ${value}`),
	]);
	return [dates, ...lines].join(", ");
}
