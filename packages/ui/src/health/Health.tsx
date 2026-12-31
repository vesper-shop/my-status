import { computed, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Card, Note } from "../shared/Card";
import { Device } from "../shared/Device";
import { FigureTable } from "../shared/FigureTable";
import { Swatch } from "../shared/Swatch";
import { YearPlot } from "../shared/YearPlot";
import type { HealthRange, HealthSeries, SleepNight } from "../types";
import { HealthRanges } from "./HealthRanges";
import { TrendPlot } from "./plots";
import { Sleep } from "./Sleep";
import { healthDay, healthRanges, healthReading, healthTable, healthTrend } from "./series";

export function Health(props: { measured: HealthSeries[]; nights: SleepNight[] }) {
	const range = signal(healthRanges[0]);
	const table = computed(() => healthTable(props.measured));
	return (
		<Card
			icon="health"
			title={t("status.health.trends")}
			aside={
				<>
					<Device kind="watch" />
					<Device kind="phone" />
					<HealthRanges range={range()} onChange={(chosen) => range.set(chosen)} />
				</>
			}
		>
			<View class="gap-6 md:flex-row">
				<Each of={props.measured} key={({ kind }) => kind.metric}>
					{(series) => <Measure series={series()} range={range()} />}
				</Each>
			</View>
			<If when={props.nights.length > 0}>
				<Sleep nights={props.nights} />
			</If>
			<FigureTable
				label={t("status.health.title")}
				columns={table().columns}
				groups={[{ title: null, rows: table().rows }]}
				totals={[]}
			/>
		</Card>
	);
}

function Measure(props: { series: HealthSeries; range: HealthRange }) {
	const hovered = signal<number | null>(null);
	const hoveredDay = signal<number | null>(null);
	const trend = computed(() => healthTrend(props.series, props.range));
	const name = () => t(`status.health.${props.series.kind.metric}`);
	const days = () => props.series.days.slice(props.series.known);
	const reading = () => {
		const index = hoveredDay();
		return index === null ? healthReading(trend(), hovered()) : healthDay(props.series, days()[index]);
	};
	return (
		<View class="gap-3 md:flex-1">
			<View class="flex-row items-center gap-2">
				<Swatch tone={props.series.kind.tone} />
				<Text class="text-sm text-foreground">{name()}</Text>
				<View class="grow">
					<Note text={reading().date} />
				</View>
				<Text class="text-xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
					{reading().value}
				</Text>
			</View>
			<TrendPlot
				trend={trend()}
				label={`${name()}, ${t(`status.health.range.${props.range.name}`)}`}
				onHover={(index) => hovered.set(index)}
			/>
			<YearPlot
				tone={props.series.kind.tone}
				days={days()}
				label={`${name()}, ${t("status.health.daily")}`}
				onHover={(index) => hoveredDay.set(index)}
			/>
		</View>
	);
}
