import { Canvas, type CanvasRenderingContext2D, computed, Text, token, View } from "nsh";
import { t } from "nsh/i18n";
import { Note } from "../shared/Card";
import { zoneClock, zoneWeekday } from "../shared/format";
import { currentTime } from "../shared/refresh";
import type { ClockCity } from "../types";

const FACE = 200;
const TURN = Math.PI * 2;

const cities: ClockCity[] = [
	{ name: "shanghai", timeZone: "Asia/Shanghai" },
	{ name: "london", timeZone: "Europe/London" },
	{ name: "newYork", timeZone: "America/New_York" },
];

export function WorldClock() {
	const time = currentTime(1000);
	return (
		<View class="size-full justify-around gap-2 rounded-[14px] border border-border bg-card p-3 md:flex-row md:items-center md:p-4">
			<Each of={cities} key={({ name }) => name}>
				{(city) => <CityClock city={city()} time={time()} />}
			</Each>
		</View>
	);
}

function CityClock(props: { city: ClockCity; time: number }) {
	const label = computed(() => zoneClock(props.time, props.city.timeZone));
	return (
		<View class="flex-row items-center gap-2.5 md:flex-col md:gap-3">
			<Canvas
				accessibilityElementsHidden
				class="size-11 shrink-0 md:size-20 lg:size-28"
				draw={(cx, { width }) => {
					const [hour, minute] = label().split(":").map(Number);
					const second = new Date(props.time).getSeconds();
					cx.scale(width / FACE, width / FACE);
					cx.translate(FACE / 2, FACE / 2);
					cx.lineCap = "round";
					for (let mark = 0; mark < 12; mark++) {
						const quarter = mark % 3 === 0;
						hand(cx, mark / 12, quarter ? 78 : 86, 94, quarter ? 5 : 3, quarter ? "foreground" : "ash");
					}
					hand(cx, (hour + minute / 60) / 12, 0, 48, 8, "foreground");
					hand(cx, (minute + second / 60) / 60, 0, 74, 6, "foreground");
					hand(cx, second / 60, -16, 82, 2.5, "clay");
					cx.fillStyle = token("clay");
					cx.beginPath();
					cx.arc(0, 0, 6, 0, TURN);
					cx.fill();
				}}
			/>
			<View class="md:items-center">
				<Note text={t(`status.clock.${props.city.name}`)} />
				<Text class="text-base font-semibold tabular-nums text-foreground md:text-xl">{label()}</Text>
				<View class="hidden md:flex">
					<Note text={zoneWeekday(props.time, props.city.timeZone)} />
				</View>
			</View>
		</View>
	);
}

function hand(
	cx: CanvasRenderingContext2D,
	turn: number,
	from: number,
	to: number,
	width: number,
	colour: "foreground" | "ash" | "clay",
) {
	const [x, y] = [Math.sin(turn * TURN), -Math.cos(turn * TURN)];
	cx.strokeStyle = token(colour);
	cx.lineWidth = width;
	cx.beginPath();
	cx.moveTo(x * from, y * from);
	cx.lineTo(x * to, y * to);
	cx.stroke();
}
