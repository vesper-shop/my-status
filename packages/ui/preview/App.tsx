import { mount, Scroll, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import {
	Health,
	type HealthDay,
	type HealthHistory,
	localDate,
	Month,
	PlaceView,
	PoundRates,
	Now,
	healthSeries,
	type PlaceMap,
	type PresenceProjection,
	type SleepNight,
	type SleepSpan,
	Purchases,
	QuotasLeft,
	ShareReceipt,
	type Spending,
	StatusTable,
	WorldClock,
} from "my-status-ui";

const DAY = 86_400_000;

const days: HealthDay[] = Array.from({ length: 28 }, (_, index) => ({
	date: localDate(Date.now() - (27 - index) * DAY),
	stepCount: 3000 + ((index * 37) % 90) * 100,
	asleepMinutes: index % 9 === 4 ? null : 360 + ((index * 53) % 15) * 10,
	appleExerciseMinutes: index === 27 ? null : 40,
}));

const today = new Date();

const cycle: SleepSpan[] = [
	{ stage: "asleepCore", minutes: 24 },
	{ stage: "asleepDeep", minutes: 31 },
	{ stage: "asleepCore", minutes: 18 },
	{ stage: "asleepREM", minutes: 22 },
	{ stage: "awake", minutes: 2 },
];

const nights: SleepNight[] = Array.from({ length: 14 }, (_, index) => ({
	date: localDate(Date.now() - (14 - index) * DAY),
	spans: Array.from({ length: 4 + (index % 2) }, () => cycle).flat(),
}));

const histories: HealthHistory[] = [
	{
		nights,
		heartRate: [],
		days,
		months: Array.from({ length: 26 }, (_, index) => ({
			start: localDate(new Date(today.getFullYear(), today.getMonth() - 25 + index, 1).getTime()),
			averageStepCount: 5000 + ((index * 37) % 40) * 100,
			averageAsleepMinutes: index === 7 ? null : 380 + ((index * 53) % 9) * 10,
			averageAppleExerciseMinutes: 20 + (index % 4) * 10,
		})),
	},
	{
		nights: [],
		heartRate: [],
		days: [
			{ date: localDate(Date.now() - DAY), stepCount: null, asleepMinutes: 420, appleExerciseMinutes: 130 },
		],
		months: [
			{
				start: localDate(new Date(today.getFullYear(), today.getMonth(), 1).getTime()),
				averageStepCount: null,
				averageAsleepMinutes: 420,
				averageAppleExerciseMinutes: 130,
			},
		],
	},
];

const map: PlaceMap = {
	width: 720,
	height: 480,
	cellWidth: 228,
	cellHeight: 366,
	built: "M200 100L520 120L500 380L220 360Z",
	green: "M40 40L160 60L120 180Z",
	water: "M560 300L700 320L680 420Z",
	rivers: "M0 260L300 240L720 300",
	roads: "M0 100L360 240L720 180",
	mainRoads: "M360 0L340 480",
	city: { name: "London", x: 360, y: 240 },
};
const presences: (PresenceProjection | null)[] = [
	{
		availability: "active",
		updatedAt: "2026-01-02T12:00:00.000Z",
		expiresAt: "2026-01-02T12:01:30.000Z",
		application: {
			displayName: "Google Chrome",
			activity: { key: "public.app-category.productivity", customLabel: "GitHub" },
			icon: { url: "/icons/google-chrome.png" },
		},
		media: { title: "Song", artist: "Singer", playback: { state: "playing" } },
		load: {
			cpuPercent: 12,
			memory: { used: 12_025_908_428, total: 17_179_869_184 },
			disk: { used: 210_400_000_000, total: 494_384_795_648 },
		},
	},
	{
		availability: "active",
		updatedAt: "2026-01-02T12:00:00.000Z",
		expiresAt: "2026-01-02T12:01:30.000Z",
		application: {
			displayName: "Xcode",
			activity: { key: "public.app-category.developer-tools", customLabel: null },
			icon: null,
		},
		media: { title: "Song", artist: null, playback: { state: "paused" } },
		load: null,
	},
	null,
];

const purchases: Spending[] = [
	{
		date: localDate(Date.now() - DAY),
		days: [
			{ date: localDate(Date.now() - 9 * DAY), categories: [{ category: "groceries", count: 9 }] },
			{
				date: localDate(Date.now() - DAY),
				categories: [
					{ category: "eating_out", count: 2 },
					{ category: "travel", count: 1 },
				],
			},
		],
	},
	{ date: localDate(Date.now()), days: [] },
];

const sharing = signal(false);

mount(() => (
	<Scroll class="flex-1 bg-background">
		<View class="mx-auto w-full max-w-[1040px] gap-6 px-4 py-10">
			<Button onPress={() => sharing.set(true)}>
				<Text class="text-foreground">Share</Text>
			</Button>
			<Each of={presences}>{(presence) => <Now presence={presence()} notice={null} note="12:00" />}</Each>
			<Now presence={presences[1]} notice="In the library" note="12:00" />
			<Now presence={null} notice="Out for lunch" note="12:00" />
			<Month onOpen={() => {}} />
			<WorldClock />
			<PlaceView map={map} />
			<StatusTable
				source={{
					presence: presences[0],
					measured: healthSeries(histories[0]),
					spending: purchases[0],
					quotas: {
						claude: null,
						codex: null,
						grok: null,
						opencodeGo: [{ period: "month", percentLeft: 4, resetsAt: Date.now() + 9 * DAY }],
						commandCode: null,
					},
				}}
			/>
			<StatusTable source={{ presence: null, measured: [], spending: null, quotas: null }} />
			<Each of={histories}>
				{(history) => <Health measured={healthSeries(history())} nights={history().nights} />}
			</Each>
			<Each of={purchases}>{(spending) => <Purchases spending={spending()} />}</Each>
			<QuotasLeft
				quotas={{
					claude: null,
					codex: null,
					grok: null,
					opencodeGo: [
						{ period: "fiveHours", percentLeft: 87, resetsAt: Date.now() + 1_800_000 },
						{ period: "month", percentLeft: 4, resetsAt: Date.now() + 9 * DAY },
						{ period: "week", percentLeft: 100, resetsAt: null },
					],
					commandCode: null,
				}}
				balances={[{ currency: "CNY", amount: 42.5 }]}
			/>
			<PoundRates
				rates={{
					days: [
						{ date: "2026-01-02", cny: 8.6, usd: 1.27, eur: 1.19 },
						{ date: "2026-01-05", cny: 8.5416, usd: 1.2781, eur: 1.1971 },
					],
				}}
			/>
		</View>
		<ShareReceipt
			open={sharing()}
			source={{
				presence: presences[0],
				notice: "In the library",
				map,
				history: histories[0],
				spending: purchases[0],
				quotas: null,
				rates: null,
			}}
			onOpenChange={(open) => sharing.set(open)}
		/>
	</Scroll>
));
