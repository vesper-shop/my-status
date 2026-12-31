import { type HealthHistory, localDate, type Quota, type Spending, type StatusSource } from "my-status-ui";
import { expect, test } from "nsh/test";
import { healthSeries } from "../src/health/series";
import { statusGoals, statusSignals } from "../src/status/rows";

const day = (ago: number) => localDate(Date.now() - ago * 86_400_000);

const historyOf = (days: [number, number][]): HealthHistory => ({
	nights: [],
	heartRate: [],
	days: days.map(([ago, stepCount]) => ({
		date: day(ago),
		stepCount,
		asleepMinutes: null,
		appleExerciseMinutes: null,
	})),
	months: [
		{
			start: `${day(0).slice(0, 7)}-01`,
			averageStepCount: 5000,
			averageAsleepMinutes: null,
			averageAppleExerciseMinutes: null,
		},
	],
});

const sourceOf = (days: [number, number][]): StatusSource => ({
	presence: null,
	measured: healthSeries(historyOf(days)),
	spending: null,
	quotas: null,
});

test("unfinished goals of today", () => {
	const [steps] = statusGoals(sourceOf([[0, 300]]), 30);
	expect(steps).toMatchObject({ met: "0/0", goal: "≥ 5,000", latest: { level: "pending", value: "300" } });
});

test("met and missed days", () => {
	const [steps] = statusGoals(
		sourceOf([
			[2, 8000],
			[1, 300],
		]),
		30,
	);
	expect(steps).toMatchObject({ met: "1/2", latest: { level: "low", date: day(1) } });
	expect(steps.days.slice(-3).map(({ level }) => level)).toEqual(["ok", "low", "none"]);
});

test("signals", () => {
	const quota = (percentLeft: number): Quota => ({ period: "week", percentLeft, resetsAt: null });
	const quotas = {
		claude: null,
		codex: null,
		grok: null,
		opencodeGo: [quota(80), quota(9)],
		commandCode: null,
	};
	expect(statusSignals({ ...sourceOf([[3, 8000]]), quotas })).toMatchObject([
		{ name: "Computer", level: "none", value: "offline" },
		{ name: "Phone data", level: "low" },
		{ name: "OpenCode Go", level: "low", value: "9% left" },
	]);
});

test("known month of purchases", () => {
	const spending: Spending = {
		date: day(1),
		days: [{ date: day(1), categories: [{ category: "coffee", count: 6 }] }],
	};
	const [purchases] = statusGoals({ ...sourceOf([]), measured: [], spending }, 365);
	expect(purchases.days.filter(({ level }) => level !== "none")).toHaveLength(31);
	expect(purchases.latest).toMatchObject({ level: "low", value: "6" });
});
