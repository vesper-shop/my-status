import { cleanup, effect, lifecycle, signal } from "nsh";

export const FIVE_MINUTES = 5 * 60_000;

export const HALF_HOUR = 30 * 60_000;

export function refreshEvery(period: number, refresh: () => void) {
	let last = Date.now();
	const run = () => {
		last = Date.now();
		refresh();
	};
	effect(() => {
		if (lifecycle() === "background") return;
		if (Date.now() - last >= period) run();
		const timer = setInterval(run, period);
		cleanup(() => clearInterval(timer));
	});
}

export function currentTime(period: number) {
	const time = signal(Date.now());
	effect(() => {
		const timer = setInterval(() => time.set(Date.now()), period);
		cleanup(() => clearInterval(timer));
	});
	return time;
}
