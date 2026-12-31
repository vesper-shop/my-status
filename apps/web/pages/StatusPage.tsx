import { computed, type JSX, type Resource, resource, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";
import {
	WeatherNow,
	type Balance,
	type ContributionDay,
	Contributions,
	DayCalendar,
	FIVE_MINUTES,
	Health,
	type HealthHistory,
	healthSeries,
	HeartRateCurve,
	known,
	HALF_HOUR,
	IconButton,
	type Memo,
	Memos,
	Moment,
	Month,
	Note,
	Now,
	type Photo,
	type PlaceMap,
	PlaceView,
	PoundRates,
	Purchases,
	type Quotas,
	QuotasLeft,
	type Rates,
	refreshEvery,
	ShareReceipt,
	StatusTable,
	type Spending,
	type Status,
	timeLabel,
	type Weather,
	type Widget,
	WorldClock,
} from "my-status-ui";
import { read } from "../api";
import { Dashboard } from "../dashboard/Dashboard";
import { arrangement } from "../dashboard/layout";
import { Library } from "../dashboard/Library";
import { defaultLayout, privateWidgets } from "../dashboard/widgets";
import { HealthRecords } from "../owner/HealthRecords";
import { Ledger } from "../owner/Ledger";
import { Todos } from "../owner/Todos";
import type { PanelName } from "../types";

const REFRESH = 30_000;

const answered = <Answer,>(part: Resource<Answer>) => part() !== undefined || part.error() !== undefined;

export function StatusPage(props: {
	owner: boolean;
	editing: boolean;
	panel: PanelName | null;
	onOpen: (panel: PanelName) => void;
	onClose: () => void;
}) {
	const updated = signal<number | null>(null);
	const status = resource(async ({ signal: abort }) => {
		const body = await read<Status>("/api/status", abort);
		updated.set(Date.now());
		return body;
	});
	const cell = computed(() => {
		const current = status();
		return current === undefined || current.place === null
			? null
			: `${current.place.latitude} ${current.place.longitude}`;
	});
	const { layout, failed, arrange } = arrangement(() => {
		const current = status();
		return current === undefined ? [] : current.layout;
	});
	const readable = computed(() =>
		layout().filter((widget) => props.owner || !privateWidgets.includes(widget)),
	);
	const uses = (widget: Widget) => computed(() => layout().includes(widget));
	const map = resource(cell, (_, { signal: abort }) => read<PlaceMap | null>("/api/map", abort));
	const health = resource(({ signal: abort }) => read<HealthHistory | null>("/api/health", abort));
	const purchases = resource(({ signal: abort }) => read<Spending | null>("/api/purchases", abort));
	const rates = resource(({ signal: abort }) => read<Rates>("/api/rates", abort));
	const quotas = resource(({ signal: abort }) => read<Quotas | null>("/api/quotas", abort));
	const balance = resource(({ signal: abort }) => read<Balance[] | null>("/api/balance", abort));
	const weather = resource(uses("weather"), (_, { signal: abort }) =>
		read<Weather | null>("/api/weather", abort),
	);
	const contributions = resource(uses("contributions"), (_, { signal: abort }) =>
		read<ContributionDay[] | null>("/api/contributions", abort),
	);
	const memos = resource(uses("memos"), (_, { signal: abort }) => read<Memo[]>("/api/memos", abort));
	const photos = resource(uses("moment"), (_, { signal: abort }) => read<Photo[]>("/api/photos", abort));
	refreshEvery(REFRESH, () => status.refetch());
	refreshEvery(FIVE_MINUTES, () => {
		for (const part of [quotas, weather, contributions]) part.refetch();
	});
	refreshEvery(HALF_HOUR, () => {
		for (const part of [health, purchases, rates, balance, memos, photos]) part.refetch();
	});
	// Drawn at once: parts that come one by one push each other down.
	const ready = () => answered(status) && answered(health) && answered(purchases);
	const placed = () => cell() !== null && (Boolean(map()) || !answered(map));
	const presence = () => {
		const current = status();
		if (current === undefined || current.presence === null || current.presence.projection === null)
			return null;
		const { projection } = current.presence;
		return status.error() && Date.parse(projection.expiresAt) <= Date.now() ? null : projection;
	};
	const notice = () => {
		const current = status();
		return current === undefined ? null : current.notice;
	};
	const measured = computed(() => {
		const history = health();
		return history ? healthSeries(history) : [];
	});
	const nights = () => {
		const history = health();
		return history ? history.nights : [];
	};
	const heartRate = () => {
		const history = health();
		return history ? history.heartRate : [];
	};
	const source = () => ({
		presence: presence(),
		measured: measured(),
		spending: known(purchases()),
		quotas: known(quotas()),
	});
	const note = () => {
		const at = updated();
		if (status.error()) return at === null ? t("page.unreachable") : t("page.stale", { time: timeLabel(at) });
		return at === null ? t("page.loading") : t("page.updated", { time: timeLabel(at) });
	};
	const widgets: Record<Widget, { filled: () => boolean; draw: () => JSX.Element }> = {
		calendar: { filled: () => true, draw: () => <Month onOpen={() => props.onOpen("calendar")} /> },
		clock: { filled: () => true, draw: () => <WorldClock /> },
		place: { filled: placed, draw: () => <PlaceView map={known(map())} /> },
		goals: { filled: () => true, draw: () => <StatusTable source={source()} /> },
		weather: {
			filled: () => Boolean(weather()),
			draw: () => <If when={weather()}>{(current) => <WeatherNow weather={current()} />}</If>,
		},
		contributions: {
			filled: () => Boolean(contributions()),
			draw: () => <If when={contributions()}>{(days) => <Contributions days={days()} />}</If>,
		},
		heart: { filled: () => heartRate().length > 0, draw: () => <HeartRateCurve spans={heartRate()} /> },
		health: {
			filled: () => measured().length > 0,
			draw: () => <Health measured={measured()} nights={nights()} />,
		},
		purchases: {
			filled: () => Boolean(purchases()),
			draw: () => <If when={purchases()}>{(spending) => <Purchases spending={spending()} />}</If>,
		},
		quotas: {
			filled: () => Boolean(quotas() || balance()),
			draw: () => <QuotasLeft quotas={known(quotas())} balances={known(balance())} />,
		},
		rates: {
			filled: () => Boolean(rates()),
			draw: () => <If when={rates()}>{(current) => <PoundRates rates={current()} />}</If>,
		},
		memos: {
			filled: () => Boolean(memos()),
			draw: () => <If when={memos()}>{(latest) => <Memos memos={latest()} />}</If>,
		},
		moment: {
			filled: () => Boolean(photos()),
			draw: () => <If when={photos()}>{(latest) => <Moment photos={latest()} />}</If>,
		},
		todos: { filled: () => true, draw: () => <Todos /> },
		records: { filled: () => true, draw: () => <HealthRecords /> },
		ledger: { filled: () => true, draw: () => <Ledger /> },
	};
	return (
		<If when={ready()} else={<Note text={t("page.loading")} />}>
			<View class="gap-3">
				<View class="pb-1">
					<Now presence={presence()} notice={notice()} note={note()} />
				</View>
				<If when={failed()}>
					<Text role="alert" class="text-sm text-destructive">
						{t("widget.failed")}
					</Text>
				</If>
				<If when={props.editing}>
					<View class="flex-row items-center">
						<View class="grow">
							<Note text={t("widget.arrange")} />
						</View>
						<IconButton icon="add" label={t("widget.add")} onPress={() => props.onOpen("library")} />
						<IconButton
							icon="restore"
							label={t("widget.restore")}
							onPress={() => void arrange(defaultLayout)}
						/>
					</View>
				</If>
				<Dashboard
					layout={readable()}
					editing={props.editing}
					filled={(widget) => widgets[widget].filled()}
					draw={(widget) => widgets[widget].draw()}
					onChange={(next) => void arrange(next)}
				/>
				<Library
					open={props.panel === "library"}
					layout={layout()}
					onChange={(next) => void arrange(next)}
					onClose={props.onClose}
				/>
				<DayCalendar open={props.panel === "calendar"} source={source()} onOpenChange={props.onClose} />
				<ShareReceipt
					open={props.panel === "receipt"}
					source={{
						presence: presence(),
						notice: notice(),
						map: known(map()),
						history: known(health()),
						spending: known(purchases()),
						quotas: known(quotas()),
						rates: known(rates()),
					}}
					onOpenChange={props.onClose}
				/>
			</View>
		</If>
	);
}
