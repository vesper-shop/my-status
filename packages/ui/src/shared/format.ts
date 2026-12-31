import { locale } from "nsh";
import { t } from "nsh/i18n";
import type { HealthReading, Usage } from "../types";

const TIME_ZONE = "Europe/London";
const DAY = 86_400_000;

const twoDigits = (value: number) => String(value).padStart(2, "0");

const noon = (date: string) => new Date(`${date}T12:00:00`);

export function localDate(time: number): string {
	const at = new Date(time);
	return `${at.getFullYear()}-${twoDigits(at.getMonth() + 1)}-${twoDigits(at.getDate())}`;
}

// Counted from noon, so a clock change neither skips nor repeats a day.
export function daysUntil(last: string, count: number): string[] {
	const end = noon(last).getTime();
	return Array.from({ length: count }, (_, index) => localDate(end - (count - 1 - index) * DAY));
}

export const recentDays = (count: number) => daysUntil(localDate(Date.now()), count);

export function monthsSince(first: string): string[] {
	const now = new Date();
	const months: string[] = [];
	for (let at = noon(first); at <= now; at.setMonth(at.getMonth() + 1)) months.push(localDate(at.getTime()));
	return months;
}

export const shortDate = (date: string) =>
	noon(date).toLocaleDateString(locale(), { month: "short", day: "numeric" });

export function monthLabel(start: string): string {
	return noon(start).toLocaleDateString(locale(), { month: "short", year: "numeric" });
}

export const weekdayIndex = (date: string) => (noon(date).getDay() + 6) % 7;

export function mondayOf(date: string): string {
	return localDate(noon(date).getTime() - weekdayIndex(date) * DAY);
}

export function dayLabel(date: string): string {
	const [yesterday, today] = recentDays(2);
	if (date === today) return t("status.day.today");
	if (date === yesterday) return t("status.day.yesterday");
	return shortDate(date);
}

export function timeLabel(time: number): string {
	return new Date(time).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
}

export const zoneClock = (time: number, timeZone: string) =>
	new Date(time).toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });

export const zoneWeekday = (time: number, timeZone: string) =>
	new Date(time).toLocaleDateString(locale(), { timeZone, weekday: "short" });

export const clockLabel = (time: number) => zoneClock(time, TIME_ZONE);

export const homeDate = (time: number) => new Date(time).toLocaleDateString("en-CA", { timeZone: TIME_ZONE });

export const weekdayLabel = (time: number) =>
	new Date(time).toLocaleDateString(locale(), {
		timeZone: TIME_ZONE,
		weekday: "short",
		month: "short",
		day: "numeric",
	});

export function resetLabel(time: number): string {
	const minutes = Math.max(0, Math.ceil((time - Date.now()) / 60_000));
	if (minutes < 60) return t("status.quotas.minutes", { count: minutes });
	const hours = Math.round(minutes / 60);
	return hours < 48
		? t("status.quotas.hours", { count: hours })
		: t("status.quotas.days", { count: Math.round(hours / 24) });
}

export function usageLabel({ used, total }: Usage, unit: number): string {
	const amount = (bytes: number) => (bytes / unit).toLocaleString(locale(), { maximumFractionDigits: 1 });
	return `${amount(used)} / ${amount(total)} GB`;
}

export const temperatureLabel = (degrees: number) => `${degrees.toFixed(1)}°`;

export const moneyLabel = (amount: number, currency: string) =>
	amount.toLocaleString(locale(), { style: "currency", currency });

export function durationLabel(total: number): string {
	const hours = Math.floor(total / 60);
	const minutes = total % 60;
	if (hours === 0) return t("status.duration.minutes", { minutes });
	if (minutes === 0) return t("status.duration.hours", { hours });
	return t("status.duration.hours_minutes", { hours, minutes });
}

export function stepsLabel(steps: number): string {
	return steps.toLocaleString(locale());
}

export const knownValues = (readings: HealthReading[]) =>
	readings.flatMap(({ value }) => (value === null ? [] : [value]));

export const lowest = (readings: HealthReading[]) => Math.min(...knownValues(readings));

export const highest = (readings: HealthReading[]) => Math.max(1, ...knownValues(readings));

export function meanOf(values: number[]): number | null {
	return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function percentChange(value: number, before: number): string {
	const percent = (value / before - 1) * 100;
	return `${percent < 0 ? "−" : "+"}${Math.abs(percent).toFixed(1)}%`;
}

export const missing = "–";
