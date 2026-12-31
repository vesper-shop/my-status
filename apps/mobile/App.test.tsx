import { type Admin, type HealthHistory, localDate, type PlaceMap, type Status } from "my-status-ui";
import { expect, open, test } from "nsh/test";

const today = localDate(Date.now());
const SYNCED_AT = new Date(new Date().setHours(9, 41, 0, 0)).getTime() / 1000;

const status: Status = {
	presence: {
		projection: {
			availability: "active",
			updatedAt: "2026-01-02T12:00:00.000Z",
			expiresAt: "2026-01-02T12:01:30.000Z",
			application: { displayName: "Ghostty", activity: null, icon: null },
			media: { title: "Song", artist: "Singer", playback: { state: "playing" } },
			load: null,
		},
	},
	place: { latitude: 51.5, longitude: -0.1 },
	notice: null,
	layout: [],
};

const map: PlaceMap = {
	width: 720,
	height: 480,
	cellWidth: 228,
	cellHeight: 366,
	built: "",
	green: "",
	water: "",
	rivers: "",
	roads: "",
	mainRoads: "",
	city: { name: "London", x: 360, y: 240 },
};

const health: HealthHistory = {
	nights: [],
	heartRate: [],
	days: [{ date: today, stepCount: 4000, asleepMinutes: 448, appleExerciseMinutes: null }],
	months: [
		{
			start: `${today.slice(0, 7)}-01`,
			averageStepCount: 4000,
			averageAsleepMinutes: 448,
			averageAppleExerciseMinutes: null,
		},
	],
};

const answers = (admin: Admin): Record<string, string> => ({
	"/api/admin": JSON.stringify(admin),
	"/api/status": JSON.stringify(status),
	"/api/map": JSON.stringify(map),
	"/api/health": JSON.stringify(health),
	"/api/purchases": JSON.stringify({
		date: today,
		days: [{ date: today, categories: [{ category: "groceries", count: 3 }] }],
	}),
	"/api/weather": "null",
	"/api/contributions": JSON.stringify([{ date: today, count: 5 }]),
	"/api/quotas": JSON.stringify({
		claude: [{ period: "week", percentLeft: 27, resetsAt: null }],
		codex: null,
		grok: null,
		opencodeGo: [
			{ period: "week", percentLeft: 87, resetsAt: null },
			{ period: "month", percentLeft: 52, resetsAt: null },
		],
		commandCode: null,
	}),
	"/api/balance": JSON.stringify([{ currency: "CNY", amount: 42.5 }]),
});

function server(admin: Admin) {
	const written: string[] = [];
	return {
		written,
		module: {
			"PhoneSync.signedIn": async () => true,
			"PhoneSync.syncedAt": async () => SYNCED_AT,
			"PhoneSync.sync": async () => "synced",
			"PhoneSync.read": async (path: string) => answers(admin)[path],
			"PhoneSync.write": async (path: string, body: string) => {
				written.push(`${path} ${body}`);
				if (path === "/api/hidden") admin.hidden = JSON.parse(body);
				else admin.notice = JSON.parse(body);
			},
		},
	};
}

test("parts of the page", async () => {
	const { module, written } = server({ hidden: ["balance"], notice: null, monzo: "connected" });
	const app = await open("./App.tsx", { modules: { "phone-sync": module } });
	await app.waitFor("Ghostty · Song – Singer");
	await app.waitFor("London");
	await app.waitFor("Sleep\u00a07\u00a0h\u00a028\u00a0min · Steps\u00a04,000");
	await app.waitFor("Today 3");
	await app.waitFor("Claude 27% · OpenCode Go 52%");
	await app.waitFor("Hidden");
	await app.waitFor("Last sync Today 09:41 AM");
	await app.press("label:Place");
	await app.press("label:Balance");
	await app.waitFor("DeepSeek CN¥42.50");
	expect(app.texts()).not.toContain("London");
	expect(written).toEqual(['/api/hidden ["balance","place"]', '/api/hidden ["place"]']);
});

test("notice", async () => {
	const { module, written } = server({ hidden: [], notice: null, monzo: "connected" });
	const app = await open("./App.tsx", { modules: { "phone-sync": module } });
	await app.waitFor("Eating");
	await app.press("Always");
	await app.press("Eating");
	await app.waitFor("No end time");
	await app.press("label:Take down");
	await app.waitFor("Studying");
	await app.type("label:Right now", " In the library ");
	await app.press("label:Publish");
	await app.waitFor("In the library");
	expect(written[0]).toBe('/api/notice {"text":"Eating","until":null}');
	expect(written[1]).toBe("/api/notice null");
	const { text, until } = JSON.parse(written[2].slice("/api/notice ".length));
	expect(text).toBe("In the library");
	expect(until).toBeGreaterThan(Date.now());
});

test("unsaved change", async () => {
	const { module } = server({ hidden: [], notice: null, monzo: "connected" });
	const refused = {
		...module,
		"PhoneSync.write": async () => {
			throw new Error("Cannot reach the status page");
		},
	};
	const app = await open("./App.tsx", { modules: { "phone-sync": refused } });
	await app.waitFor("London");
	await app.press("label:Place");
	await app.waitFor("Not saved. Try again");
	await app.waitFor("London");
});

test("sign-in", async () => {
	const { module } = server({ hidden: [], notice: null, monzo: "connected" });
	const results = ["notOwner", "synced"];
	const app = await open("./App.tsx", {
		modules: {
			"phone-sync": {
				...module,
				"PhoneSync.signedIn": async () => results.length === 0,
				"PhoneSync.signIn": async () => String(results.shift()),
			},
		},
	});
	await app.press("Sign in with my-auth");
	await app.waitFor("This account does not own this page");
	await app.press("Sign in with my-auth");
	await app.waitFor("Ghostty · Song – Singer");
});

test("sync by hand", async () => {
	const { module } = server({ hidden: [], notice: null, monzo: "connected" });
	const results = ["unreachable", "synced"];
	const app = await open("./App.tsx", {
		modules: {
			"phone-sync": {
				...module,
				"PhoneSync.syncedAt": async () => (results.length === 0 ? SYNCED_AT : null),
				"PhoneSync.sync": async () => String(results.shift()),
			},
		},
	});
	await app.waitFor("Cannot connect");
	await app.press("label:Sync");
	await app.waitFor("Last sync Today 09:41 AM");
});

test("ended session", async () => {
	const { module } = server({ hidden: [], notice: null, monzo: "connected" });
	const signedIn = [true, false];
	const app = await open("./App.tsx", {
		modules: {
			"phone-sync": {
				...module,
				"PhoneSync.signedIn": async () => signedIn.shift() === true,
				"PhoneSync.sync": async () => "signedOut",
			},
		},
	});
	await app.waitFor("Not signed in");
	await app.waitFor("Sign in with my-auth");
});
