import { addTranslations } from "nsh/i18n";
import en from "./locales/en.json";
import ja from "./locales/ja.json";
import zh from "./locales/zh.json";
import type { Language, PlainTexts, TextKey, TextValue } from "./types";

declare module "nsh/i18n" {
	interface Translations extends PlainTexts {
		"status.duration.hours": { hours: TextValue };
		"status.duration.hours_minutes": { hours: TextValue; minutes: TextValue };
		"status.duration.minutes": { minutes: TextValue };
		"status.health.average": { value: TextValue };
		"status.table.left": { percent: TextValue };
		"status.table.synced": { date: TextValue };
		"status.spending.count": { count: TextValue };
		"status.quotas.days": { count: TextValue };
		"status.quotas.hours": { count: TextValue };
		"status.quotas.minutes": { count: TextValue };
		"status.contributions.day": { date: TextValue; count: TextValue };
		"status.contributions.total": { count: TextValue };
		"status.receipt.steps": { days: TextValue };
		"status.day.from": { date: TextValue };
		"status.rates.source": { date: TextValue };
	}
}

const translations: Record<Language, Record<TextKey, string>> = { en, ja, zh };

addTranslations(translations);
