import { computed, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";
import { homeDate, monthLabel, weekdayIndex } from "../shared/format";
import { currentTime } from "../shared/refresh";
import { weekdayName } from "./names";

const WEEK = 7;
const weekdays = Array.from({ length: WEEK }, (_, day) => day + 1);

export function Month(props: { onOpen: () => void }) {
	const time = currentTime(60_000);
	const date = computed(() => homeDate(time()));
	const weeks = computed(() => {
		const [year, month] = date().split("-").map(Number);
		const before = weekdayIndex(`${date().slice(0, 8)}01`);
		const length = new Date(year, month, 0).getDate();
		return Array.from({ length: Math.ceil((before + length) / WEEK) }, (_, week) =>
			weekdays.map((day) => week * WEEK + day - before).map((day) => (day < 1 || day > length ? null : day)),
		);
	});
	const today = () => Number(date().slice(8));
	return (
		<Button
			onPress={props.onOpen}
			accessibilityHint={t("status.calendar.title")}
			class="size-full gap-1 rounded-[14px] border border-border bg-card p-4 hover:bg-hover focus-visible:outline-2 focus-visible:outline-ring"
		>
			<Text class="px-1 pb-1 text-sm font-semibold text-foreground">{monthLabel(date())}</Text>
			<View accessibilityElementsHidden class="flex-row">
				<Each of={weekdays}>
					{(day) => (
						<Text class="flex-1 text-center text-[11px] text-muted-foreground">{weekdayName(day())}</Text>
					)}
				</Each>
			</View>
			<View accessibilityElementsHidden class="grow justify-between">
				<Each of={weeks()}>
					{(week) => (
						<View class="flex-row">
							<Each of={week()}>
								{(day) => (
									<View class="flex-1 items-center">
										<View
											class="h-6 w-6 items-center justify-center rounded-full"
											classList={{ "bg-clay": day() === today() }}
										>
											<Text
												class="text-xs tabular-nums text-foreground"
												classList={{ "font-semibold text-card": day() === today() }}
											>
												{day() === null ? "" : String(day())}
											</Text>
										</View>
									</View>
								)}
							</Each>
						</View>
					)}
				</Each>
			</View>
		</Button>
	);
}
