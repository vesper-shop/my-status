import {
	type Admin,
	type ContributionDay,
	type HealthRecords,
	type Memo,
	type MonthSpending,
	type Photo,
	type PlaceMap,
	type Spending,
	type Entry,
	type HealthHistory,
	localDate,
	monthLabel,
	type Quotas,
	type Rates,
	type Status,
	type Todo,
	type Weather,
} from "my-status-ui";
import { type App, expect, open, test } from "nsh/test";

const status: Status = {
	presence: {
		projection: {
			availability: "active",
			updatedAt: "2026-01-02T12:00:00.000Z",
			expiresAt: "2026-01-02T12:01:30.000Z",
			application: { displayName: "Ghostty", activity: null, icon: null },
			media: null,
			load: {
				cpuPercent: 12,
				memory: { used: 12_025_908_428, total: 17_179_869_184 },
				disk: { used: 210_400_000_000, total: 494_384_795_648 },
			},
		},
	},
	place: { latitude: 51.5, longitude: -0.1 },
	notice: "In the library",
	layout: [
		"clock",
		"calendar",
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
	],
};

const midnight = new Date().setHours(0, 0, 0, 0);

const history: HealthHistory = {
	heartRate: [
		{ start: midnight, average: 54.4, minimum: 49, maximum: 66 },
		{ start: midnight + 30 * 60_000, average: 71.6, minimum: 58, maximum: 104 },
	],
	nights: [
		{
			date: localDate(Date.now()),
			spans: [
				{ stage: "asleepCore", minutes: 200 },
				{ stage: "asleepDeep", minutes: 70 },
			],
		},
	],
	days: [{ date: localDate(Date.now()), stepCount: 4000, asleepMinutes: null, appleExerciseMinutes: null }],
	months: [
		{
			start: "2026-01-01",
			averageStepCount: 5000,
			averageAsleepMinutes: null,
			averageAppleExerciseMinutes: null,
		},
	],
};

const admin: Admin = { hidden: ["spending"], notice: null, monzo: "disconnected" };

const entries: Entry[] = [
	{
		source: "vesper",
		id: "1",
		date: "2026-01-02",
		amount: -340,
		currency: "GBP",
		description: "Coffee",
		category: "coffee",
	},
];

const spending: Spending = {
	date: localDate(Date.now()),
	days: [{ date: localDate(Date.now()), categories: [{ category: "groceries", count: 3 }] }],
};

const months: MonthSpending[] = [
	{ start: "2026-01-01", categories: [{ category: "coffee", amount: 340, count: 1 }] },
];

const records: HealthRecords = {
	days: [
		{
			date: localDate(Date.now()),
			quantities: {
				HKQuantityTypeIdentifierOxygenSaturation: { average: 0.965, minimum: 0.9, maximum: 1 },
				HKQuantityTypeIdentifierDistanceCycling: { sum: 5200 },
			},
			categories: { HKCategoryTypeIdentifierSleepAnalysis: [{ value: 4, count: 3, minutes: 61.4 }] },
			night: [],
		},
	],
};

const rates: Rates = { days: [{ date: "2026-01-02", cny: 8.5416, usd: 1.2781, eur: 1.1971 }] };

const quotas: Quotas = {
	claude: [{ period: "fiveHours", percentLeft: 64, resetsAt: null }],
	codex: null,
	grok: null,
	opencodeGo: [{ period: "week", percentLeft: 87, resetsAt: Date.now() + 7_200_000 }],
	commandCode: null,
};

const weather: Weather = {
	temperature: 3.8,
	feelsLike: 0.6,
	lowest: 2,
	highest: 5.5,
	humidity: 88,
	windSpeed: 12.3,
	sky: "rain",
	hours: [{ start: midnight, temperature: 3.6, sky: "cloud" }],
};

const contributions: ContributionDay[] = [
	{ date: localDate(Date.now() - 86_400_000), count: 1200 },
	{ date: localDate(Date.now()), count: 35 },
];

const memos: Memo[] = [
	{ url: "https://example.com/memo/1", content: "First\n\n#daily", createdAt: "2026-01-02T12:00:00.000Z" },
];

const photos: Photo[] = [
	{ url: "https://example.com/?photo=1", title: "Bridge", thumbnail: "https://example.com/1.jpg" },
];

const todos: Todo[] = [{ date: localDate(Date.now()), text: "Return books", completed: false }];

const map: PlaceMap = {
	width: 720,
	height: 480,
	cellWidth: 228,
	cellHeight: 366,
	built: "",
	green: "",
	water: "M560 300L700 320L680 420Z",
	rivers: "",
	roads: "",
	mainRoads: "M360 0L340 480",
	city: { name: "London", x: 360, y: 240 },
};

const json = <Body,>(body: Body) => ({ body: JSON.stringify(body) });

const visitor = {
	"GET */api/status": json(status),
	"GET */api/map": json(map),
	"GET */api/health": json(history),
	"GET */api/purchases": json(spending),
	"GET */api/rates": json(rates),
	"GET */api/quotas": json(quotas),
	"GET */api/weather": json(weather),
	"GET */api/contributions": json(contributions),
	"GET */api/memos": json(memos),
	"GET */api/photos": json(photos),
	"GET */api/balance": json([{ currency: "CNY", amount: 42.5 }]),
	"GET */api/admin": json(null),
};

test("visitor", async () => {
	const app = await open("./App.tsx", { network: visitor });
	await app.waitFor("Ghostty");
	await app.waitFor("In the library");
	await app.waitFor("label:Place, London");
	for (const text of [
		"4,000",
		"Groceries",
		"8.5416",
		"87%",
		"resets in 2 h",
		"No answer",
		"4 h 30 min",
		"1 h 10 min",
		"CN¥42.50",
		"72",
		"58–104",
		"64%",
		"3.8°",
		"1,235 contributions in a year",
		"First #daily",
		"label:Bridge",
	])
		await app.waitFor(text);
	expect(app.texts()).not.toContain("To-dos");
	await expect(app.press("label:Edit widgets")).rejects.toThrow();
});

const signedIn = {
	...visitor,
	"GET */api/admin": json(admin),
	"GET */api/ledger*": json(entries),
	"GET */api/spending*": json(months),
	"GET */api/health/records*": json(records),
	"GET */api/todos": json(todos),
	"PUT */api/hidden": { status: 500 },
	"PUT */api/layout": { status: 204 },
};

test("owner", async () => {
	const app = await open("./App.tsx", { network: signedIn });
	for (const text of [
		"Largest purchases",
		"-£3.40",
		"£3.40",
		"Blood oxygen",
		"96.5%",
		"5.2 km",
		"1 h 1 min",
		"Return books",
	])
		await app.waitFor(text);
	await expect(app.press("label:Sign in")).rejects.toThrow();
});

const position = (app: App, text: string) => app.texts().indexOf(text);

test("arranging widgets", async () => {
	const app = await open("./App.tsx", { network: signedIn, width: 1280, height: 900 });
	await app.waitFor("Return books");
	await app.press("label:Edit widgets");
	await app.press("label:Remove Memos");
	expect(app.texts()).not.toContain("First #daily");
	await app.press("label:Widgets");
	await app.press("Memos");
	await app.press("label:Close");
	await app.waitFor("First #daily");
	expect(position(app, "Clock")).toBeLessThan(position(app, "Place"));
	await app.drag("Clock", "Place");
	await app.waitUntil(() => position(app, "Place") < position(app, "Clock"));
	await app.press("label:Restore default");
	await app.press("label:Done");
	expect(app.texts()).not.toContain("Drag to arrange");
});

test("refused arrangement", async () => {
	const app = await open("./App.tsx", { network: { ...signedIn, "PUT */api/layout": { status: 500 } } });
	await app.waitFor("Return books");
	await app.press("label:Edit widgets");
	await app.press("label:Remove Memos");
	await app.waitFor("Not saved. Try again");
	await app.waitFor("First #daily");
});

test("settings", async () => {
	const app = await open("./App.tsx", { network: signedIn });
	await app.press("label:Settings");
	await app.press("label:Health");
	await app.waitFor("That did not work. Try again");
	await app.waitFor("Monzo not connected");
	await app.press("label:Back");
	await app.waitFor("Ghostty");
});

test("calendar", async () => {
	const app = await open("./App.tsx", { network: visitor, locale: "en" });
	await app.waitFor("4,000");
	await app.press("label:Calendar");
	await app.waitFor("Groceries 3");
	await app.press("label:Close");
	expect(app.texts()).not.toContain("Groceries 3");
	await app.press(monthLabel(localDate(Date.now())));
	await app.waitFor("Groceries 3");
});

test("sharing", async () => {
	const app = await open("./App.tsx", { network: visitor });
	await app.waitFor("4,000");
	await app.press("label:Receipt");
	await app.waitFor("This month");
	await app.press("label:Close");
	expect(app.texts()).not.toContain("This month");
});

test("unreachable server", async () => {
	const app = await open("./App.tsx", { network: { "GET */api/*": { status: 500 } } });
	await app.waitFor("Cannot connect. Trying again shortly");
});

test("about page", async () => {
	const app = await open("./App.tsx", { network: visitor });
	await app.press("label:About");
	await app.waitFor("Never shown");
	await app.press("Pleasure1234");
	await app.waitFor("Ghostty");
});

test("language and theme", async () => {
	const app = await open("./App.tsx", { network: visitor, locale: "en", colorScheme: "light" });
	await app.waitFor("Health");
	await app.press("label:Switch to 中文");
	await app.waitFor("健康");
	await app.waitUntil(() => !app.texts().some((text) => /^Dec \d/.test(text)));
	await app.press("label:切换到深色");
	expect(app.storage()).toEqual({ language: "zh", theme: "dark" });
});

test("kept language", async () => {
	const app = await open("./App.tsx", { network: visitor, locale: "en", storage: { language: "ja" } });
	await app.waitFor("達成");
});
