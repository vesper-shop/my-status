import type { Layout, Widget } from "my-status-ui";

// A widget moves to the next row when its width does not fit, and the ones left share the room.
const third = "basis-full md:basis-[30%] md:grow-[4]";
const half = "basis-full md:basis-[46%] md:grow-[6]";
const twoThirds = "basis-full md:basis-[62%] md:grow-[8]";
const whole = "basis-full";

export const widgetClass: Record<Widget, string> = {
	calendar: "basis-[190px] grow-[3] md:basis-[23%]",
	clock: "basis-[130px] grow-[2] md:basis-[38%] md:grow-[5]",
	place: third,
	goals: whole,
	weather: "basis-full md:basis-[280px] md:grow-[4]",
	contributions: twoThirds,
	heart: whole,
	health: whole,
	purchases: whole,
	quotas: half,
	rates: half,
	memos: half,
	moment: half,
	todos: whole,
	records: whole,
	ledger: whole,
};

/** The order the server starts with too. */
export const defaultLayout: Layout = [
	"calendar",
	"clock",
	"place",
	"goals",
	"weather",
	"contributions",
	"heart",
	"health",
	"purchases",
	"quotas",
	"rates",
	"memos",
	"moment",
	"todos",
	"records",
	"ledger",
];

/** Only the owner can read what these show. */
export const privateWidgets: Widget[] = ["todos", "records", "ledger"];
