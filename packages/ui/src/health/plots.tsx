import type { JSX } from "nsh";
import { Area, Bar, Dot, Grid, Plot, PlotAxis } from "nsh/base/plot";
import { highest, monthLabel, shortDate } from "../shared/format";
import { crossLineClass, motion } from "../shared/motion";
import type { HealthMetric, HealthPlotProps, HealthPoint, HealthTrend } from "../types";

const ridge = ({ value, average }: HealthPoint) => (average === null ? Number(value) : average);

export function TrendPlot(props: HealthPlotProps & { trend: HealthTrend }) {
	const Marks = marks[props.trend.series.kind.metric];
	const ticks = () => {
		const { points, range } = props.trend;
		if (range.name !== "all") return range.ticks;
		return [1, 3, 5, 7].map((eighth) => Math.floor((points.length * eighth) / 8));
	};
	// Written out here, since a plot calls its format untracked and would keep the old language.
	const tickLabel = () => {
		const { points, step } = props.trend;
		const written = points.map(({ date }) => (step === "month" ? monthLabel(date) : shortDate(date)));
		return (index: number) => written[index];
	};
	return (
		<Plot
			data={props.trend.points}
			xScale={{ type: "band", paddingInner: 0.3, paddingOuter: 0 }}
			yScale={{
				type: "linear",
				domain: [0, Math.max(props.trend.series.kind.goal, highest(props.trend.points)) * 1.1],
			}}
			accessibilityLabel={props.label}
			motion={motion}
			appearGeneration={1}
			crossLineClass={crossLineClass}
			onHoverChange={({ index }) => props.onHover(index)}
			class="mb-5 h-20"
		>
			<Marks />
			<Grid
				y={[props.trend.series.kind.goal]}
				class="stroke-foreground/45"
				style={{ strokeDasharray: "3 3" }}
			/>
			<PlotAxis
				tickValues={ticks()}
				format={tickLabel()}
				labelClass="pt-1.5 text-xs tabular-nums text-foreground/70"
			/>
		</Plot>
	);
}

const marks: Record<HealthMetric, () => JSX.Element> = {
	asleepMinutes: () => (
		<Bar value="value" stagger={0.6} cornerRadii={2} inactiveOpacity={0.45} class="fill-plum" />
	),
	stepCount: () => (
		<>
			<Area
				y1={ridge}
				curve="natural"
				backgroundClass="bg-clay/12"
				class="stroke-clay"
				style={{ strokeWidth: 2 }}
			/>
			<Dot value="value" stagger={0.6} r={1.5} inactiveOpacity={0.5} class="fill-clay" />
		</>
	),
	appleExerciseMinutes: () => (
		<Bar value="value" stagger={0.6} cornerRadii={2} inactiveOpacity={0.45} class="fill-sage" />
	),
};
