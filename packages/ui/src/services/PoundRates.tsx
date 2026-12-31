import { signal, Text, View } from "nsh";
import { Area, Plot } from "nsh/base/plot";
import { t } from "nsh/i18n";
import { Card, Note } from "../shared/Card";
import { percentChange, shortDate } from "../shared/format";
import { crossLineClass, motion } from "../shared/motion";
import type { RateReading, Rates } from "../types";

export function PoundRates(props: { rates: Rates }) {
	const currencies = () => [
		{ code: "CNY", readings: props.rates.days.map(({ date, cny }) => ({ date, value: cny })) },
		{ code: "USD", readings: props.rates.days.map(({ date, usd }) => ({ date, value: usd })) },
		{ code: "EUR", readings: props.rates.days.map(({ date, eur }) => ({ date, value: eur })) },
	];
	return (
		<Card
			icon="pound"
			title={t("status.rates.title")}
			aside={
				<Note
					text={t("status.rates.source", {
						date: shortDate(props.rates.days[props.rates.days.length - 1].date),
					})}
				/>
			}
		>
			<View class="grow">
				<Each of={currencies()} key={({ code }) => code}>
					{(currency) => <RateRow code={currency().code} readings={currency().readings} />}
				</Each>
			</View>
		</Card>
	);
}

function RateRow(props: { code: string; readings: RateReading[] }) {
	const hovered = signal<number | null>(null);
	const latest = () => props.readings[props.readings.length - 1].value;
	const change = () => percentChange(latest(), props.readings[0].value);
	const hint = () => {
		const index = hovered();
		if (index === null) return "";
		const { date, value } = props.readings[index];
		return `${shortDate(date)}  ${value.toFixed(4)}`;
	};
	const domain = (): [number, number] => {
		const values = props.readings.map(({ value }) => value);
		const [low, high] = [Math.min(...values), Math.max(...values)];
		return low === high ? [low - 1, high + 1] : [low, high];
	};
	return (
		<View class="grow flex-row items-center gap-3 border-t border-border py-1.5">
			<Text class="w-10 text-sm text-foreground">{props.code}</Text>
			<Plot
				data={props.readings}
				y="value"
				yScale={{ type: "linear", domain: domain() }}
				accessibilityLabel={`${props.code} ${latest()} ${change()}`}
				motion={motion}
				appearGeneration={1}
				onHoverChange={({ index }) => hovered.set(index)}
				crossLineClass={crossLineClass}
				dotClass="size-2 rounded-full bg-foreground"
				tooltipPlacement="pointer"
				tooltipOffset={8}
				tooltipContent={
					<View class="rounded-md bg-primary px-2 py-1">
						<Text class="text-xs tabular-nums text-primary-foreground">{hint()}</Text>
					</View>
				}
				class="min-h-7 flex-1 self-stretch"
			>
				<Area
					y1="value"
					y0={domain()[0]}
					curve="natural"
					backgroundClass="bg-foreground/7"
					class="stroke-foreground/60"
					style={{ strokeWidth: 2 }}
				/>
			</Plot>
			<Text class="w-20 text-right text-sm font-semibold tabular-nums text-foreground">
				{latest().toFixed(4)}
			</Text>
			<Text class="w-14 text-right text-[13px] tabular-nums text-muted-foreground">{change()}</Text>
		</View>
	);
}
