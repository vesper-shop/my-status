import { computed, token } from "nsh";
import { Cell, Plot } from "nsh/base/plot";
import type { HealthPlotProps, HealthReading, Tone } from "../types";
import { highest, lowest, mondayOf, weekdayIndex } from "./format";
import { motion } from "./motion";

export function YearPlot(props: HealthPlotProps & { tone: Tone; days: HealthReading[] }) {
	const cells = computed(() =>
		props.days.map(({ date, value }) => ({
			value,
			week: mondayOf(date),
			weekday: String(weekdayIndex(date)),
		})),
	);
	const weeks = computed(() => [...new Set(cells().map(({ week }) => week))]);
	return (
		<Plot
			data={cells()}
			xScale={{ type: "band", domain: weeks(), paddingInner: 0.18 }}
			yScale={{ type: "band", domain: ["0", "1", "2", "3", "4", "5", "6"], paddingInner: 0.18 }}
			colorScale={{
				type: "sequential",
				domain: [lowest(props.days), highest(props.days)],
				range: [`color-mix(in srgb, ${token(props.tone)} 18%, ${token("card")})`, token(props.tone)],
				unknown: `color-mix(in srgb, ${token(props.tone)} 8%, ${token("card")})`,
			}}
			accessibilityLabel={props.label}
			motion={motion}
			appearGeneration={1}
			onHoverChange={({ index }) => props.onHover(index)}
			style={{ aspectRatio: weeks().length / 7 }}
		>
			<Cell
				x="week"
				y="weekday"
				value="value"
				stagger={0.6}
				cornerRadii={1}
				hoverCellClass="outline outline-foreground outline-offset-1"
			/>
		</Plot>
	);
}
