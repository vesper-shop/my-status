import { computed, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Card, Note } from "../shared/Card";
import { dayLabel, stepsLabel } from "../shared/format";
import { YearPlot } from "../shared/YearPlot";
import type { ContributionDay } from "../types";

const sum = (days: ContributionDay[]) => days.reduce((total, { count }) => total + count, 0);

export const contributionLabel = (days: ContributionDay[]) =>
	t("status.contributions.total", { count: stepsLabel(sum(days)) });

export function Contributions(props: { days: ContributionDay[] }) {
	const hovered = signal<number | null>(null);
	// By the root, so one busy day does not pale all the others.
	const readings = computed(() =>
		props.days.map(({ date, count }) => ({ date, value: count === 0 ? null : Math.sqrt(count) })),
	);
	const periods = () => [
		{ name: t("status.day.today"), days: 1 },
		{ name: t("status.health.week"), days: 7 },
		{ name: t("status.health.range.month"), days: 30 },
	];
	const caption = () => {
		const index = hovered();
		if (index === null) return contributionLabel(props.days);
		const { date, count } = props.days[index];
		return t("status.contributions.day", { date: dayLabel(date), count });
	};
	return (
		<Card icon="contributions" title={t("status.contributions.title")} aside={<Note text={caption()} />}>
			<YearPlot
				tone="sage"
				days={readings()}
				label={contributionLabel(props.days)}
				onHover={(index) => hovered.set(index)}
			/>
			<View class="grow flex-row items-end gap-6">
				<Each of={periods()} key={({ days }) => days}>
					{(period) => (
						<View class="flex-row items-baseline gap-1.5">
							<Note text={period().name} />
							<Text class="text-sm font-semibold tabular-nums text-foreground">
								{stepsLabel(sum(props.days.slice(-period().days)))}
							</Text>
						</View>
					)}
				</Each>
			</View>
		</Card>
	);
}
