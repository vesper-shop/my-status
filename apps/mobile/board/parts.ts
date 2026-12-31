import {
	type Balance,
	contributionLabel,
	dayLabel,
	healthSeries,
	latestReading,
	missing,
	moneyLabel,
	type Quotas,
	quotaServices,
	type Section,
	songLabel,
	type Spending,
	type Status,
	temperatureLabel,
} from "my-status-ui";
import { t } from "nsh/i18n";
import type { PageParts } from "../types";

export function partLabel(section: Section, parts: PageParts): string {
	const { status, map, weather, health, purchases, contributions, quotas, balance } = parts;
	switch (section) {
		case "presence":
			return status === null ? missing : presenceLabel(status);
		case "place":
			return map === null || map.city === null ? missing : map.city.name;
		case "weather":
			return weather === null ? missing : temperatureLabel(weather.temperature);
		case "health":
			return health === null
				? missing
				: healthSeries(health)
						.map(
							({ kind, days }) => `${t(`status.health.${kind.metric}`)} ${latestReading(kind, days).value}`,
						)
						// A line breaks between two readings and not inside one.
						.map((reading) => reading.replaceAll(" ", "\u00a0"))
						.join(" · ");
		case "spending":
			return purchases === null ? missing : purchaseLabel(purchases);
		case "contributions":
			return contributions === null ? missing : contributionLabel(contributions);
		case "quotas":
			return quotas === null ? missing : quotaLabel(quotas);
		case "balance":
			return balance === null ? missing : balanceLabel(balance);
	}
}

function presenceLabel({ presence }: Status): string {
	if (presence === null || presence.projection === null) return t("status.presence.away");
	const { application, media } = presence.projection;
	return [
		application === null ? t("status.presence.using") : application.displayName,
		...(media === null ? [] : [songLabel(media)]),
	].join(" · ");
}

function purchaseLabel({ date, days }: Spending): string {
	const count = days
		.filter((day) => day.date === date)
		.flatMap(({ categories }) => categories)
		.reduce((sum, category) => sum + category.count, 0);
	return `${dayLabel(date)} ${t("status.spending.count", { count })}`;
}

function quotaLabel(shown: Quotas): string {
	const least = quotaServices(shown).flatMap(({ name, quotas }) =>
		quotas === null || quotas.length === 0
			? []
			: [`${name} ${Math.min(...quotas.map(({ percentLeft }) => percentLeft))}%`],
	);
	return least.length === 0 ? missing : least.join(" · ");
}

const balanceLabel = (balances: Balance[]) =>
	["DeepSeek", ...balances.map(({ amount, currency }) => moneyLabel(amount, currency))].join(" ");
