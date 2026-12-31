import { createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vite-plus/test";
import type {
	Admin,
	Entry,
	HealthDay,
	HealthHistory,
	HealthRecord,
	HealthType,
	MonthSpending,
	PlaceMap,
	PresenceData,
	Quota,
	Quotas,
	Report,
	Spending,
	Status,
	Weather,
} from "../../../packages/ui/src/types/protocol";
import { accessToken, Account, claims, OWNER, signed } from "./account";
import { Bank } from "./bank";
import { Feeds } from "./feeds";
import type { BankTransaction, Claims, Document, Headers, Json, Worker } from "./types";
import { bearer, get, NOBODY, ORIGIN, send, runTimer, startWorker } from "./worker";

let account: Account;
let bank: Bank;
let device: Headers;
let session: string;
let feeds: Feeds;
let owner: Headers;
let worker: Worker;

beforeAll(async () => {
	account = new Account();
	bank = new Bank();
	feeds = new Feeds();
	worker = await startWorker();
	owner = cookies(await finishSignIn(await startSignIn()));
	session = await (await openDeviceSession(await startDeviceSignIn())).json();
	device = bearer(session);
}, 40_000);

afterAll(async () => {
	account.close();
	bank.close();
	feeds.close();
	await worker.stop();
});

beforeEach(async () => {
	feeds.decisions = [];
	await worker.sql(
		"DELETE FROM health_quantity; DELETE FROM health_category; DELETE FROM heart_rate; DELETE FROM ledger; DELETE FROM hidden; DELETE FROM notice; DELETE FROM layout; DELETE FROM report; DELETE FROM monzo; DELETE FROM monzo_sign_in;",
	);
	await clear();
	Object.assign(bank, {
		approved: true,
		tokenValid: true,
		revoked: false,
		pages: 0,
		grants: [],
		webhooks: [],
		loggedOut: false,
		transactions: [],
	});
});

const cookies = (response: Response): Headers => ({
	cookie: response.headers
		.getSetCookie()
		.map((cookie) => cookie.split(";")[0])
		.join("; "),
});

async function startSignIn() {
	const response = await get("/auth/sign-in", NOBODY);
	const { searchParams } = new URL(String(response.headers.get("location")));
	account.challenge = String(searchParams.get("code_challenge"));
	return { state: String(searchParams.get("state")), browser: cookies(response) };
}

const finishSignIn = ({ state, browser }: { state: string; browser: Headers }) =>
	get(`/auth/callback?code=code&state=${state}`, browser);

const DEVICE = "http://127.0.0.1:50000/signed-in";

async function startDeviceSignIn() {
	const verifier = randomBytes(32).toString("base64url");
	account.challenge = createHash("sha256").update(verifier).digest("base64url");
	const response = await get(
		`/auth/device?redirect_uri=${DEVICE}&state=state&code_challenge=${account.challenge}`,
		NOBODY,
	);
	const { searchParams } = new URL(String(response.headers.get("location")));
	expect(Object.fromEntries(searchParams)).toEqual({
		response_type: "code",
		client_id: "my-status",
		redirect_uri: DEVICE,
		scope: "openid",
		state: "state",
		code_challenge: account.challenge,
		code_challenge_method: "S256",
	});
	return { code: "code", verifier, redirect_uri: DEVICE };
}

const openDeviceSession = (answer: Json) => send("POST", "/auth/device", NOBODY, answer);

// Whole days from noon in UTC, so a clock change repeats no date.
const day = (ago: number) => {
	const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/London" });
	return new Date(Date.parse(`${today}T12:00:00Z`) - ago * 86_400_000).toISOString().slice(0, 10);
};

const status = async (): Promise<Status> => (await get("/api/status", NOBODY)).json();
const purchases = async () => {
	const spending: Spending | null = await (await get("/api/purchases", NOBODY)).json();
	return spending;
};
const health = async () => {
	const history: HealthHistory | null = await (await get("/api/health", NOBODY)).json();
	return history;
};
const presence = async () => (await status()).presence;
const admin = async (): Promise<Admin> => (await get("/api/admin", owner)).json();
const ledger = async (): Promise<Entry[]> => (await get("/api/ledger", owner)).json();

const snapshot: PresenceData = {
	availability: "active",
	lease: { ttlSeconds: 90 },
	application: {
		displayName: "Google Chrome",
		activity: { key: "public.app-category.productivity", customLabel: "GitHub" },
		icon: { url: "/icons/google-chrome.png" },
	},
	media: { title: "Song", artist: "Singer", playback: { state: "playing" } },
	load: { cpuPercent: 12, memory: { used: 11, total: 16 }, disk: { used: 210, total: 460 } },
};

const nothing: Report = {
	claude: null,
	codex: null,
	grok: null,
	weather: null,
	contributions: null,
	todos: null,
};

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

let sequence = 0;

const publish = () => {
	sequence += 1;
	return send("PUT", "/api/presence", device, { meta: { sequence }, data: snapshot });
};

const clear = () => {
	sequence += 1;
	return send("POST", "/api/presence/clear", device, { meta: { sequence }, data: { reason: "paused" } });
};

const transaction: BankTransaction = {
	id: "tx",
	created: `${day(1)}T12:00:00.000Z`,
	settled: "",
	amount: -510,
	currency: "GBP",
	description: "SECRET CAFE LONDON GBR",
	merchant: { name: "Secret Cafe" },
	category: "eating_out",
	decline_reason: null,
};

async function importTransactions() {
	await worker.sql("UPDATE monzo SET synced_at = synced_at - 10800000");
	await runTimer();
}

async function signInState() {
	const url: string = await (await send("POST", "/api/monzo", owner, null)).json();
	return String(new URL(url).searchParams.get("state"));
}

const callback = (state: string) => get(`/monzo/callback?code=code&state=${state}`, NOBODY);

const document: Document = JSON.parse(
	await readFile(new URL("../../web/public/api/openapi.json", import.meta.url), "utf8"),
);

const documented = Object.entries(document.paths).flatMap(([path, operations]) =>
	Object.entries(operations).map(([method, { security }]) => ({
		path,
		method: method.toUpperCase(),
		security,
	})),
);

test("errors", async () => {
	const unauthorized = await get("/api/ledger", NOBODY);
	const missing = await get("/api/nothing", NOBODY);
	const refused = await send("DELETE", "/api/status", NOBODY, null);
	expect([unauthorized.status, missing.status, refused.status]).toEqual([401, 404, 405]);
	expect(await unauthorized.json()).toEqual({ error: "Unauthorized" });
	expect(await missing.json()).toEqual({ error: "Not found" });
	expect(await refused.json()).toEqual({ error: "Method not allowed" });
	expect(unauthorized.headers.get("www-authenticate")).toContain("/.well-known/oauth-protected-resource");
	expect(refused.headers.get("allow")).toBe("GET");
});

test("missing files", async () => {
	const missing = await get("/app.0000000000.js", NOBODY);
	expect(missing.status).toBe(404);
	expect(missing.headers.get("cache-control")).toBe("no-store, no-transform");
	expect(await missing.text()).toContain("Page not found");
});

test("access tokens", async () => {
	const ledgerWith = async (token: string) => (await get("/api/ledger", bearer(token))).status;
	expect(await ledgerWith(accessToken(claims()))).toBe(200);
	const wrong: Partial<Claims>[] = [
		{ sub: "someone" },
		{ aud: "https://memos.kawa.ee" },
		{ iss: "https://example.com" },
		{ exp: Math.floor(Date.now() / 1000) - 600 },
	];
	for (const part of wrong) {
		expect(await ledgerWith(accessToken({ ...claims(), ...part })), JSON.stringify(part)).toBe(401);
	}
	expect(await ledgerWith(signed(claims(), generateKeyPairSync("ed25519").privateKey))).toBe(401);
	expect(await ledgerWith("a.b.c")).toBe(401);
	for (const path of ["/api/admin", "/api/balance"]) {
		expect((await get(path, bearer("wrong"))).status, path).toBe(401);
		expect((await get(path, { ...owner, ...bearer("wrong") })).status, path).toBe(401);
	}
});

test("periods", async () => {
	const insert = (ago: number) =>
		`INSERT INTO ledger (source, id, date, amount, currency, description, category)
		VALUES ('vesper', '${ago}', '${day(ago)}', -340, 'GBP', 'Costa', 'coffee');`;
	await worker.sql([0, 29, 30, 200].map(insert).join(""));
	const ids = async (query: string) => {
		const entries: Entry[] = await (await get(`/api/ledger${query}`, owner)).json();
		return entries.map(({ id }) => id);
	};
	expect(await ids("")).toEqual(["0", "29"]);
	const months: MonthSpending[] = await (await get("/api/spending", owner)).json();
	expect(months.flatMap(({ categories }) => categories).reduce((sum, { amount }) => sum + amount, 0)).toBe(
		680,
	);
	expect(await ids(`?to=${day(30)}`)).toEqual(["30"]);
	expect(await ids(`?from=${day(200)}&to=${day(29)}`)).toEqual(["29", "30", "200"]);
	for (const query of [`?from=${day(366)}`, `?from=${day(0)}&to=${day(1)}`, "?from=yesterday"]) {
		expect((await get(`/api/ledger${query}`, owner)).status, query).toBe(400);
	}
	await worker.sql("DELETE FROM ledger");
});

test("HEAD", async () => {
	const head = (path: string) => fetch(ORIGIN + path, { method: "HEAD" });
	expect((await head("/api/status")).status).toBe(200);
	expect((await head("/api/ledger")).status).toBe(401);
});

test("late settlement", async () => {
	bank.transactions = [transaction];
	await callback(await signInState());
	await importTransactions();
	bank.transactions = [{ ...transaction, amount: -620, settled: `${day(0)}T04:00:00.000Z` }];
	await importTransactions();
	expect(await ledger()).toMatchObject([{ amount: -620, settled: `${day(0)}T04:00:00.000Z` }]);
});

test("empty page", async () => {
	expect(await status()).toEqual({
		presence: { projection: null },
		place: null,
		notice: null,
		layout: expect.any(Array),
	});
	expect(await purchases()).toBeNull();
});

test("access", async () => {
	const strangers = [NOBODY, bearer("wrong"), { cookie: "__Host-session=wrong" }];
	const closed = documented.filter(({ security }) => security.every((scheme) => "bearer" in scheme));
	expect(closed).not.toHaveLength(0);
	const undocumented = ["POST", "DELETE"].map((method) => ({ method, path: "/api/monzo" }));
	for (const { method, path } of [...closed, ...undocumented]) {
		for (const headers of strangers) {
			expect((await send(method, path, headers, [])).status, `${method} ${path}`).toBe(401);
		}
		for (const headers of [device, owner]) {
			expect((await send(method, path, headers, [])).status, `${method} ${path}`).not.toBe(401);
		}
	}
});

test("device sign-in and sign-out", async () => {
	expect((await get("/auth/device", NOBODY)).status).toBe(400);
	expect((await openDeviceSession({ code: "code", verifier: "other" })).status).toBe(400);
	const answer = await startDeviceSignIn();
	expect((await openDeviceSession({ ...answer, verifier: "other" })).status).toBe(400);
	account.user = "someone";
	expect((await openDeviceSession(answer)).status).toBe(403);
	account.user = OWNER;
	const phone = bearer(await (await openDeviceSession(answer)).json());
	expect((await get("/api/ledger", phone)).status).toBe(200);
	await send("POST", "/auth/sign-out", phone, null);
	expect((await get("/api/ledger", phone)).status).toBe(401);
});

test("sign-in and sign-out", async () => {
	const response = await finishSignIn(await startSignIn());
	expect(response.headers.get("location")).toBe(`${ORIGIN}/`);
	const [cookie] = response.headers.getSetCookie();
	for (const flag of ["HttpOnly", "Secure", "SameSite=Lax"]) expect(cookie).toContain(flag);
	const browser = cookies(response);
	expect(await (await get("/api/admin", browser)).json()).toEqual({
		hidden: [],
		notice: null,
		monzo: "disconnected",
	});
	await send("POST", "/auth/sign-out", browser, null);
	expect(await (await get("/api/admin", browser)).json()).toBeNull();
	expect(await (await get("/api/admin", owner)).json()).not.toBeNull();
});

test("refused sign-ins", async () => {
	const { state, browser } = await startSignIn();
	expect((await get("/auth/callback", browser)).status).toBe(400);
	expect((await finishSignIn({ state, browser: NOBODY })).status).toBe(400);
	expect((await finishSignIn({ state: "forged", browser })).status).toBe(400);
	account.challenge = "other";
	expect((await finishSignIn({ state, browser })).status).toBe(400);
	const denied = await get("/auth/callback?error=access_denied", browser);
	expect([denied.status, denied.headers.get("location")]).toEqual([302, `${ORIGIN}/`]);
	account.user = "someone";
	const stranger = await finishSignIn(await startSignIn());
	account.user = OWNER;
	expect(stranger.status).toBe(403);
	expect(stranger.headers.getSetCookie()).toEqual([]);
});

test("expired session", async () => {
	const browser = cookies(await finishSignIn(await startSignIn()));
	await worker.sql("UPDATE session SET expires = 0 WHERE rowid = (SELECT max(rowid) FROM session)");
	expect(await (await get("/api/admin", browser)).json()).toBeNull();
});

test("presence", async () => {
	expect((await publish()).status).toBe(204);
	expect(await presence()).toEqual({
		projection: {
			availability: "active",
			updatedAt: expect.stringMatching(TIMESTAMP),
			expiresAt: expect.stringMatching(TIMESTAMP),
			application: snapshot.application,
			media: snapshot.media,
			load: snapshot.load,
		},
	});
	expect((await clear()).status).toBe(204);
	expect(await presence()).toEqual({ projection: null });
});

test("late presence", async () => {
	const late = { meta: { sequence }, data: snapshot };
	await clear();
	expect((await send("PUT", "/api/presence", device, late)).status).toBe(409);
	expect(await presence()).toEqual({ projection: null });
});

test("map of the place", async () => {
	const map = async (): Promise<PlaceMap | null> => (await get("/api/map", NOBODY)).json();
	expect(await map()).toBeNull();
	await send("PUT", "/api/place", device, { latitude: 51.5, longitude: -0.1 });
	expect(await map()).toMatchObject({ width: 720, height: 480, city: { name: "London" } });
	await send("PUT", "/api/hidden", owner, ["place"]);
	expect(await map()).toBeNull();
	await send("PUT", "/api/hidden", owner, []);
	await send("PUT", "/api/place", device, null);
});

test("place", async () => {
	const place = async () => (await status()).place;
	const london = { latitude: 51.5, longitude: -0.1 };
	expect((await send("PUT", "/api/place", device, london)).status).toBe(204);
	expect(await place()).toEqual(london);
	expect((await send("PUT", "/api/place", device, { ...london, longitude: -0.1278 })).status).toBe(422);
	const paris = { latitude: 48.9, longitude: 2.4 };
	await send("PUT", "/api/place", device, paris);
	expect(await worker.sql("SELECT * FROM place")).toEqual([[1, 48.9, 2.4]]);
	await send("PUT", "/api/hidden", owner, ["place"]);
	expect(await place()).toBeNull();
	await send("PUT", "/api/hidden", owner, []);
	expect(await place()).toEqual(paris);
	await send("PUT", "/api/place", device, null);
	expect(await place()).toBeNull();
});

test("notice", async () => {
	const notice = async () => (await status()).notice;
	const later = Date.now() + 60_000;
	expect((await send("PUT", "/api/notice", NOBODY, { text: "Out", until: null })).status).toBe(401);
	expect((await send("PUT", "/api/notice", device, { text: "Out", until: null })).status).toBe(204);
	expect(await notice()).toBe("Out");
	await send("PUT", "/api/notice", device, { text: "在图书馆", until: later });
	expect(await notice()).toBe("在图书馆");
	expect((await admin()).notice).toEqual({ text: "在图书馆", until: later });
	await send("PUT", "/api/notice", device, { text: "Out", until: Date.now() - 1 });
	expect(await notice()).toBeNull();
	expect((await admin()).notice).toBeNull();
	await send("PUT", "/api/notice", device, { text: "Out", until: null });
	await send("PUT", "/api/notice", device, null);
	expect(await notice()).toBeNull();
});

test("refused bodies", async () => {
	const meta = { sequence: sequence + 1 };
	const refused: [string, Headers, Json, number][] = [
		["/api/presence", device, null, 400],
		["/api/presence", device, { meta, data: { ...snapshot, window: { title: "secret.rs" } } }, 400],
		["/api/presence", device, { meta, data: { ...snapshot, media: "a".repeat(20_000) } }, 413],
		["/api/presence", device, { meta, data: { ...snapshot, availability: "idle" } }, 422],
		["/api/hidden", owner, ["everything"], 400],
		["/api/layout", owner, ["clock", "clock"], 422],
		["/api/layout", owner, ["everything"], 400],
		["/api/report", device, { ...nothing, todos: [{ date: day(0), text: " ", completed: false }] }, 422],
		["/api/report", device, { ...nothing, place: null }, 400],
		["/api/notice", device, { text: " ", until: null }, 422],
		["/api/health/records", device, { days: [] }, 422],
		["/api/health/heart-rate", device, { spans: [] }, 422],
		["/api/health/heart-rate", device, { spans: [{ start: 0, average: 60 }] }, 400],
		["/api/health/records", device, { days: [{ date: day(0), heartRate: 60 }] }, 400],
		["/api/health/records", device, { days: [record(day(0), { HeartRate: { sum: 60 } })] }, 422],
	];
	for (const [path, key, body, code] of refused) {
		expect((await send("PUT", path, key, body)).status, path).toBe(code);
	}
	expect(await status()).toEqual({
		presence: { projection: null },
		place: null,
		notice: null,
		layout: expect.any(Array),
	});
	expect(await purchases()).toBeNull();
});

test("idle presence", { timeout: 20_000 }, async () => {
	await publish();
	await new Promise((resolve) => setTimeout(resolve, 12_000));
	expect(await presence()).toMatchObject({ projection: { application: snapshot.application } });
});

test("ledger without Monzo", async () => {
	const insert = (id: number, ago: number) =>
		`INSERT INTO ledger (source, id, date, amount, currency, description, category)
		VALUES ('vesper', '${id}', '${day(ago)}', -340, 'GBP', 'Secret', 'coffee');`;
	const coffee = (ago: number) => ({ date: day(ago), categories: [{ category: "coffee", count: 1 }] });
	await worker.sql(insert(1, 3));
	expect(await purchases()).toEqual({ date: day(3), days: [coffee(3)] });
	await worker.sql(insert(2, 0));
	expect(await purchases()).toEqual({ date: day(1), days: [coffee(3)] });
	await worker.sql("DELETE FROM ledger");
});

const STEPS = "HKQuantityTypeIdentifierStepCount";
const EXERCISE = "HKQuantityTypeIdentifierAppleExerciseTime";
const HEART_RATE = "HKQuantityTypeIdentifierHeartRate";
const SLEEP = "HKCategoryTypeIdentifierSleepAnalysis";

const catalog = await readFile(
	new URL("../../../crates/protocol/src/health/catalog.rs", import.meta.url),
	"utf8",
);
const quantityTypes = [...new Set(catalog.match(/HKQuantityTypeIdentifier\w+/g))];

const record = (date: string, quantities: HealthRecord["quantities"]): HealthRecord => ({
	date,
	quantities,
	categories: {},
	night: [],
});

test("long history", async () => {
	const dates = Array.from({ length: 100 }, (_, ago) => day(ago)).reverse();
	for (const part of [dates.slice(0, 50), dates.slice(50)]) {
		const days = part.map((date) => record(date, { [STEPS]: { sum: 123_449 } }));
		expect((await send("PUT", "/api/health/records", device, { days })).status).toBe(204);
	}
	const months = [...new Set(dates.map((date) => date.slice(0, 7)))];
	expect(await health()).toMatchObject({
		days: dates.map((date) => ({ date, stepCount: 123449 })),
		months: months.map((month) => ({ start: `${month}-01`, averageStepCount: 123449 })),
	});
});

test("largest upload", async () => {
	const quantities = Object.fromEntries(
		quantityTypes.map((type) => [type, { average: 70.123456789, minimum: 50.123456789, maximum: 160.5 }]),
	);
	const days = Array.from({ length: 50 }, (_, ago) => record(day(49 - ago), quantities));
	expect((await send("PUT", "/api/health/records", device, { days })).status).toBe(204);
	const types: HealthType[] = await (await get("/api/health/types", owner)).json();
	expect(types.map(({ identifier }) => identifier)).toEqual([...quantityTypes].sort());
	expect(types.find(({ identifier }) => identifier === HEART_RATE)).toEqual({
		identifier: HEART_RATE,
		unit: "count/min",
		first: day(49),
		last: day(0),
		days: 50,
	});
});

test("health records", async () => {
	const days: HealthRecord[] = [
		{
			date: day(40),
			quantities: { [STEPS]: { sum: 5012.4 } },
			categories: { [SLEEP]: [{ value: 3, count: 9, minutes: 300.5 }] },
			night: [{ stage: "asleepCore", minutes: 300.5 }],
		},
		record(day(1), { [STEPS]: { sum: 12 }, [HEART_RATE]: { average: 71.5, minimum: 48, maximum: 162 } }),
	];
	await send("PUT", "/api/health/records", device, { days });
	const read = async (query: string) => (await get(`/api/health/records${query}`, owner)).json();
	expect(await read(`?from=${day(40)}`)).toEqual({ days });
	expect(await read("")).toEqual({ days: [days[1]] });
	expect(await read(`?from=${day(40)}&type=${STEPS}`)).toEqual({
		days: [record(day(40), { [STEPS]: { sum: 5012.4 } }), record(day(1), { [STEPS]: { sum: 12 } })],
	});
	expect((await get("/api/health/records?type=HeartRate", owner)).status).toBe(400);
});

test("heart rate", async () => {
	const read = async (): Promise<HealthHistory | null> => (await get("/api/health", NOBODY)).json();
	const span = { average: 61.5, minimum: 52, maximum: 80 };
	const upload = (hours: number[]) => ({
		spans: hours.map((hour) => ({ start: Date.parse(`${day(0)}T00:00:00Z`) + hour * 3_600_000, ...span })),
	});
	await send("PUT", "/api/health/records", device, { days: [record(day(0), { [STEPS]: { sum: 1200 } })] });
	expect(await read()).toMatchObject({ heartRate: [] });
	for (const hours of [
		[1, 1.5, 4],
		[0, 0.5],
	]) {
		expect((await send("PUT", "/api/health/heart-rate", device, upload(hours))).status).toBe(204);
		expect(await read()).toMatchObject({ heartRate: upload(hours).spans });
	}
	await send("PUT", "/api/hidden", owner, ["health"]);
	expect(await read()).toBeNull();
});

test("health upload", async () => {
	const heartRate = { average: 71.5, minimum: 48, maximum: 162 };
	const yesterday: HealthRecord = {
		date: day(1),
		quantities: { [STEPS]: { sum: 5012.4 }, [HEART_RATE]: heartRate },
		categories: {
			[SLEEP]: [
				{ value: 0, count: 1, minutes: 500 },
				{ value: 2, count: 3, minutes: 20 },
				{ value: 3, count: 9, minutes: 300.5 },
				{ value: 5, count: 4, minutes: 130 },
			],
			HKWorkoutTypeIdentifier: [{ value: 37, count: 1, minutes: 31 }],
		},
		night: [
			{ stage: "asleepCore", minutes: 300.5 },
			{ stage: "awake", minutes: 20 },
			{ stage: "asleepREM", minutes: 130 },
		],
	};
	const days = [yesterday, record(day(0), { [STEPS]: { sum: 1200 }, [EXERCISE]: { sum: 14 } })];
	expect((await send("PUT", "/api/health/records", device, { days })).status).toBe(204);
	const shown: HealthDay = {
		date: day(1),
		stepCount: 5012,
		asleepMinutes: 431,
		appleExerciseMinutes: null,
	};
	expect(await health()).toMatchObject({
		days: [shown, { date: day(0), stepCount: 1200, asleepMinutes: null, appleExerciseMinutes: 14 }],
		nights: [
			{ date: day(40), spans: [{ stage: "asleepCore", minutes: 300.5 }] },
			{ date: day(1), spans: yesterday.night },
		],
	});
	expect(await worker.sql(`SELECT * FROM health_quantity WHERE type = '${HEART_RATE}'`)).toEqual([
		[HEART_RATE, day(1), null, 71.5, 48, 162],
	]);
	expect(await worker.sql("SELECT value, count, minutes FROM health_category ORDER BY type, value")).toEqual([
		[0, 1, 500],
		[2, 3, 20],
		[3, 9, 300.5],
		[5, 4, 130],
		[37, 1, 31],
	]);
	await send("PUT", "/api/health/records", device, { days: [record(day(0), { [STEPS]: { sum: 2400 } })] });
	expect(await health()).toMatchObject({
		days: [shown, { date: day(0), stepCount: 2400, asleepMinutes: null, appleExerciseMinutes: null }],
	});
});

test("monthly averages", async () => {
	const exercise = { [EXERCISE]: { sum: 30 } };
	await send("PUT", "/api/health/records", device, {
		days: [
			record("2024-01-31", { ...exercise, [STEPS]: { sum: 1000 } }),
			record("2024-02-01", { ...exercise, [STEPS]: { sum: 2000 } }),
			record("2024-02-02", { ...exercise, [STEPS]: { sum: 2500 } }),
			record("2024-02-03", exercise),
		],
	});
	const month = (start: string, averageStepCount: number) => ({
		start,
		averageStepCount,
		averageAsleepMinutes: null,
		averageAppleExerciseMinutes: 30,
	});
	expect(await health()).toMatchObject({
		months: [month("2024-01-01", 1000), month("2024-02-01", 2250)],
	});
});

test("hidden sections", async () => {
	await publish();
	await send("PUT", "/api/health/records", device, {
		days: [record(day(0), { [STEPS]: { sum: 100 } })],
	});
	expect(await health()).not.toBeNull();
	await send("PUT", "/api/hidden", owner, ["presence", "place", "health", "spending"]);
	expect(await presence()).toBeNull();
	expect(await health()).toBeNull();
	await send("PUT", "/api/hidden", owner, []);
	expect(await presence()).toMatchObject({ projection: { application: snapshot.application } });
});

test("Monzo sign-in", async () => {
	bank.approved = false;
	const state = await signInState();
	expect((await callback("forged")).status).toBe(400);
	expect((await callback(state)).headers.get("location")).toBe(`${ORIGIN}/`);
	expect((await callback(state)).status).toBe(400);
	await importTransactions();
	expect((await admin()).monzo).toBe("unapproved");
	bank.approved = true;
	await importTransactions();
	expect((await admin()).monzo).toBe("connected");
	await send("DELETE", "/api/monzo", owner, null);
	expect((await admin()).monzo).toBe("disconnected");
	expect(bank.grants).toEqual(["authorization_code"]);
});

test("Monzo webhook", async () => {
	await callback(await signInState());
	await importTransactions();
	await importTransactions();
	expect(bank.webhooks).toHaveLength(1);
	const { origin, pathname } = new URL(String(bank.webhooks[0]));
	expect(origin).toBe("https://status.kawa.ee");
	bank.transactions = [transaction];
	expect((await send("POST", "/monzo/webhook/guess", NOBODY, null)).status).toBe(404);
	expect(await ledger()).toEqual([]);
	const forged = { type: "transaction.created", data: { ...transaction, id: "forged" } };
	expect((await send("POST", pathname, NOBODY, forged)).status).toBe(204);
	await vi.waitFor(async () => expect((await ledger()).map(({ id }) => id)).toEqual(["tx"]));
	await worker.sql("UPDATE monzo SET token_expires = 0");
	expect((await send("POST", pathname, NOBODY, null)).status).toBe(503);
	expect(bank.grants).toEqual(["authorization_code"]);
	await send("DELETE", "/api/monzo", owner, null);
	expect(bank.webhooks).toEqual([]);
	expect(bank.loggedOut).toBe(true);
	expect((await send("POST", pathname, NOBODY, null)).status).toBe(404);
});

test("Monzo refusal", async () => {
	bank.revoked = true;
	expect((await callback(await signInState())).status).toBe(400);
	expect((await get("/monzo/callback?error=access_denied", NOBODY)).status).toBe(302);
	expect((await get("/monzo/callback", NOBODY)).status).toBe(400);
});

test("Monzo import", async () => {
	bank.transactions = [
		transaction,
		{ ...transaction, id: "tx_2", category: "personal_care", merchant: { name: "Secret Shop" } },
		{ ...transaction, id: "tx_3", merchant: null },
		{ ...transaction, id: "tx_4", decline_reason: "INSUFFICIENT_FUNDS" },
		{ ...transaction, id: "tx_5", created: `${day(0)}T00:30:00.000Z` },
		{ ...transaction, id: "tx_6", amount: 40_000, merchant: null },
		{ ...transaction, id: "tx_7", amount: 510 },
	];
	await callback(await signInState());
	await importTransactions();
	await importTransactions();
	const entries = await ledger();
	expect(entries.map((entry) => entry.id).sort()).toEqual(["tx", "tx_2", "tx_3", "tx_5"]);
	expect(entries).toContainEqual({
		source: "monzo",
		id: "tx",
		date: day(1),
		created: transaction.created,
		settled: null,
		amount: -510,
		currency: "GBP",
		description: "SECRET CAFE LONDON GBR",
		merchant: "Secret Cafe",
		category: "coffee",
	});
	const page = await (await get("/api/purchases", NOBODY)).text();
	const shown: Spending = JSON.parse(page);
	expect(shown).toEqual({
		date: day(1),
		days: [
			{
				date: day(1),
				categories: [
					{ category: "coffee", count: 1 },
					{ category: "shopping", count: 1 },
				],
			},
		],
	});
	for (const secret of ["Secret", "SECRET", "510", "GBP", "personal_care"])
		expect(page).not.toContain(secret);
});

test("recent import", async () => {
	bank.transactions = [transaction];
	await callback(await signInState());
	await runTimer();
	await runTimer();
	expect(bank.pages).toBe(1);
	await importTransactions();
	expect(bank.pages).toBe(2);
	await callback(await signInState());
	await runTimer();
	expect(bank.pages).toBe(3);
});

test("sorting purchases", async () => {
	bank.transactions = [transaction, { ...transaction, id: "tx_2", merchant: null }];
	feeds.working = false;
	await callback(await signInState());
	await importTransactions();
	expect(await ledger()).toEqual([]);
	feeds.working = true;
	await importTransactions();
	await importTransactions();
	expect(Object.fromEntries((await ledger()).map(({ id, category }) => [id, category]))).toEqual({
		tx: "coffee",
		tx_2: "other",
	});
	expect(feeds.decisions).toMatchObject([
		{
			input: {
				state: {
					purchase_0: {
						merchant: "Secret Cafe",
						description: "SECRET CAFE LONDON GBR",
						pounds: 5.1,
						bank_category: "eating_out",
					},
				},
			},
			options: { gateway: { id: "default", collectLog: false } },
		},
	]);
});

test("Monzo paging", async () => {
	bank.transactions = Array.from({ length: 230 }, (_, index) => ({ ...transaction, id: `tx_${index}` }));
	await callback(await signInState());
	await importTransactions();
	expect(bank.pages).toBe(3);
	expect(await ledger()).toHaveLength(230);
});

test("Monzo token refresh and revocation", async () => {
	await callback(await signInState());
	bank.tokenValid = false;
	await importTransactions();
	bank.tokenValid = true;
	await importTransactions();
	expect(bank.grants).toEqual(["authorization_code", "refresh_token"]);
	expect((await admin()).monzo).toBe("connected");
	bank.tokenValid = false;
	bank.revoked = true;
	await importTransactions();
	await importTransactions();
	expect((await admin()).monzo).toBe("disconnected");
});

test("days covered by another source", async () => {
	await worker.sql(
		`INSERT INTO ledger (source, id, date, amount, currency, description, category)
		VALUES ('vesper', 'v', '${day(1)}', -340, 'GBP', 'Costa', 'coffee')`,
	);
	bank.transactions = [transaction, { ...transaction, id: "tx_today", created: new Date().toISOString() }];
	await callback(await signInState());
	await importTransactions();
	await importTransactions();
	const entries = await ledger();
	expect(entries.map((entry) => entry.id)).toEqual(["tx_today", "v"]);
	expect(entries[1]).toEqual({
		source: "vesper",
		id: "v",
		date: day(1),
		amount: -340,
		currency: "GBP",
		description: "Costa",
		category: "coffee",
	});
	expect(await purchases()).toEqual({
		date: day(1),
		days: [{ date: day(1), categories: [{ category: "coffee", count: 1 }] }],
	});
});

test("secrets in logs", () => {
	const output = worker.output.join("");
	for (const secret of [session, "gateway-token", "account_token", "access_1", "refresh_1", "Secret Cafe"])
		expect(output).not.toContain(secret);
});

test("exchange rates", async () => {
	feeds.working = false;
	expect((await get("/api/rates", NOBODY)).status).toBe(502);
	feeds.working = true;
	const rates = { days: [{ date: "2026-12-28", cny: 8.5416, usd: 1.2781, eur: 1.1971 }] };
	const answer = await get("/api/rates", NOBODY);
	expect(answer.headers.get("cache-control")).toBe("public, max-age=3600");
	expect(await answer.json()).toEqual(rates);
	feeds.working = false;
	expect(await (await get("/api/rates?again", NOBODY)).json()).toEqual(rates);
	feeds.working = true;
});

test("quotas", async () => {
	const quotas = async () => (await get("/api/quotas", NOBODY)).json();
	const left = { percentLeft: 87, resetsAt: Date.parse("2026-12-29T00:00:00.000Z") };
	expect(await quotas()).toEqual({
		claude: null,
		codex: null,
		grok: null,
		opencodeGo: ["fiveHours", "week", "month"].map((period) => ({ period, ...left })),
		commandCode: null,
	});
	await send("PUT", "/api/hidden", owner, ["quotas"]);
	expect(await quotas()).toBeNull();
});

test("report from the Mac", async () => {
	const read = async (path: string, headers: Headers) => (await get(path, headers)).json();
	const report = async (parts: Partial<Report>) =>
		(await send("PUT", "/api/report", device, { ...nothing, ...parts })).status;
	const quotas = async (): Promise<Quotas> => read("/api/quotas", NOBODY);
	const weather: Weather = {
		temperature: 3.8,
		feelsLike: 0.6,
		lowest: 2,
		highest: 5.5,
		humidity: 88,
		windSpeed: 12.3,
		sky: "rain",
		hours: [{ start: Date.now(), temperature: 3.6, sky: "cloud" }],
	};
	const later = Date.now() + 3_600_000;
	const contributions = [{ date: day(0), count: 5 }];
	const todo = (ago: number) => ({ date: day(ago), text: "Secret errand", completed: false });
	expect(await report({ weather, contributions, todos: [todo(1), todo(0)] })).toBe(204);
	const claude: Quota[] = [{ period: "week", percentLeft: 27, resetsAt: later }];
	await report({ claude, codex: [{ period: "month", percentLeft: 4, resetsAt: Date.now() - 1 }] });
	expect(await quotas()).toMatchObject({ claude, codex: null, grok: null });
	expect(await read("/api/weather", NOBODY)).toEqual(weather);
	expect(await read("/api/contributions", NOBODY)).toEqual(contributions);
	expect(await read("/api/todos", owner)).toEqual([todo(0)]);
	await send("PUT", "/api/hidden", owner, ["place", "contributions"]);
	expect(await read("/api/weather", NOBODY)).toBeNull();
	expect(await read("/api/contributions", NOBODY)).toBeNull();
	await send("PUT", "/api/hidden", owner, []);
	await worker.sql("UPDATE report SET read_at = read_at - 14400000");
	expect(await read("/api/weather", NOBODY)).toBeNull();
});

test("layout", async () => {
	expect((await status()).layout).toContain("weather");
	expect((await send("PUT", "/api/layout", owner, ["clock", "calendar"])).status).toBe(204);
	expect((await status()).layout).toEqual(["clock", "calendar"]);
});

test("memos and photos", async () => {
	const read = async (path: string) => (await get(path, NOBODY)).json();
	const site = "http://127.0.0.1:8796";
	expect(await read("/api/memos")).toEqual([
		{ url: `${site}/memos/#memo-latest`, content: "latest", createdAt: "2026-12-01T00:00:00.000Z" },
		{ url: `${site}/memos/#memo-pinned`, content: "pinned", createdAt: "2026-01-01T00:00:00.000Z" },
	]);
	expect(await read("/api/photos")).toEqual([
		{ url: `${site}/moment/?photo=p`, title: "Bridge", thumbnail: `${site}/moment/api/photos/p/thumb` },
	]);
});

test("balance", async () => {
	const balance = async (headers: Headers) => (await get("/api/balance", headers)).json();
	const known = [{ currency: "CNY", amount: 42.5 }];
	await send("PUT", "/api/hidden", owner, []);
	expect(await balance(NOBODY)).toEqual(known);
	await send("PUT", "/api/hidden", owner, ["balance"]);
	expect(await balance(NOBODY)).toBeNull();
	expect(await balance(owner)).toEqual(known);
});

test("documented routes", async () => {
	for (const { method, path, security } of documented) {
		const response = await send(method, path, owner, []);
		expect([404, 405, 500], `${method} ${path}`).not.toContain(response.status);
		const open = security.every((scheme) => Object.keys(scheme).length === 0);
		const readers = open ? "*" : null;
		expect(response.headers.get("access-control-allow-origin"), path).toBe(readers);
	}
});
