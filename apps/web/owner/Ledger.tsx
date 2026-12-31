import { computed, resource, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";
import {
	BarRows,
	Card,
	type Category,
	dayLabel,
	type Entry,
	FigureTable,
	groupParts,
	GroupLegend,
	missing,
	moneyLabel,
	monthLabel,
	type MonthSpending,
	recentDays,
	spendingCategories,
	Swatch,
	toneOf,
} from "my-status-ui";
import { read } from "../api";
import { ListFooter } from "./ListFooter";

const YEAR = 365;
const MONTHS = 6;
const PAGE = 10;

const pounds = (pence: number) => (pence === 0 ? missing : moneyLabel(pence / 100, "GBP"));

export function Ledger() {
	const [from] = recentDays(YEAR);
	const months = resource(async ({ signal: abort }) => {
		const body = await read<MonthSpending[]>(`/api/spending?from=${from}`, abort);
		return body.slice(-MONTHS);
	});
	const entries = resource(({ signal: abort }) => read<Entry[]>(`/api/ledger?from=${from}`, abort));
	return (
		<View class="gap-3">
			<If when={months()}>
				{(known) => <If when={known().length > 0}>{() => <Months months={known()} />}</If>}
			</If>
			<If when={entries()}>
				{(known) => (
					<View class="gap-3 md:flex-row md:items-start">
						<View class="md:flex-1">
							<Entries title={t("owner.largest")} entries={largest(known())} />
						</View>
						<View class="md:flex-1">
							<Entries title={t("owner.ledger")} entries={known()} />
						</View>
					</View>
				)}
			</If>
		</View>
	);
}

const largest = (entries: Entry[]) =>
	entries.filter(({ amount }) => amount < 0).sort((a, b) => a.amount - b.amount);

function Months(props: { months: MonthSpending[] }) {
	const amounts = computed(() =>
		props.months.map(({ categories }) => new Map(categories.map((item) => [item.category, item.amount]))),
	);
	const spent = (month: number, category: Category) => {
		const amount = amounts()[month].get(category);
		return amount === undefined ? 0 : amount;
	};
	const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
	const totals = () => amounts().map((month) => sum([...month.values()]));
	const all = () => sum(totals());
	return (
		<Card icon="lock" title={t("owner.months")} aside={<GroupLegend />}>
			<BarRows
				rows={props.months.map(({ start }, month) => ({
					name: monthLabel(start),
					parts: groupParts((category) => spent(month, category)),
					total: pounds(totals()[month]),
				}))}
			/>
			<FigureTable
				label={t("owner.months")}
				columns={[
					...props.months.map(({ start }) => monthLabel(start)),
					t("status.spending.total"),
					t("status.spending.share"),
				]}
				groups={[
					{
						title: null,
						rows: spendingCategories.map(({ category, tone }) => {
							const values = props.months.map((_, month) => spent(month, category));
							return {
								name: t(`status.spending.category.${category}`),
								tone,
								values: [
									...values.map(pounds),
									pounds(sum(values)),
									`${Math.round((sum(values) / Math.max(1, all())) * 100)}%`,
								],
							};
						}),
					},
				]}
				totals={[
					{
						name: t("status.spending.total"),
						tone: null,
						values: [...totals().map(pounds), pounds(all()), "100%"],
					},
				]}
			/>
		</Card>
	);
}

function Entries(props: { title: string; entries: Entry[] }) {
	const count = signal(PAGE);
	return (
		<Card icon="lock" title={props.title} aside={null}>
			<If
				when={props.entries.length > 0}
				else={<Text class="text-sm text-muted-foreground">{t("owner.no_entries")}</Text>}
			>
				<View>
					<Each of={props.entries.slice(0, count())} key={(entry) => `${entry.source}:${entry.id}`}>
						{(entry) => (
							<View class="flex-row items-center gap-3 border-t border-border py-1">
								<Text class="w-20 text-[13px] tabular-nums text-muted-foreground">
									{dayLabel(entry().date)}
								</Text>
								<Swatch tone={toneOf(entry().category)} />
								<Text class="flex-1 truncate text-sm text-foreground">{entry().description}</Text>
								<Text class="text-sm tabular-nums text-foreground">
									{moneyLabel(entry().amount / 100, entry().currency)}
								</Text>
							</View>
						)}
					</Each>
				</View>
			</If>
			<If when={props.entries.length > PAGE}>
				<ListFooter
					left={Math.max(0, props.entries.length - count())}
					onMore={() => count.set(count() + PAGE)}
					onLess={() => count.set(PAGE)}
					expanded={count() > PAGE}
				/>
			</If>
		</Card>
	);
}
