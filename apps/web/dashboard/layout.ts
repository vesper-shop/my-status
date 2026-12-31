import { signal } from "nsh";
import type { Layout, Widget } from "my-status-ui";
import { request } from "../api";

export function moved(layout: Layout, widget: Widget, index: number): Layout {
	const others = layout.filter((other) => other !== widget);
	return [...others.slice(0, index), widget, ...others.slice(index)];
}

/** Shows a change at once and goes back to the layout before it when the server refuses. */
export function arrangement(saved: () => Layout) {
	const chosen = signal<Layout | null>(null);
	const failed = signal(false);
	const layout = () => {
		const own = chosen();
		return own === null ? saved() : own;
	};
	const arrange = async (next: Layout) => {
		const before = layout();
		chosen.set(next);
		failed.set(false);
		try {
			await request("PUT", "/api/layout", next, null);
		} catch {
			failed.set(true);
			if (chosen() === next) chosen.set(before);
		}
	};
	return { layout, failed, arrange };
}
