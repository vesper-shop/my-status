import { Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Card, Note } from "../shared/Card";
import { moneyLabel, resetLabel } from "../shared/format";
import { Meter } from "../shared/Meter";
import type { Balance, Quota, Quotas } from "../types";
import { quotaServices } from "./quotas";

const LOW = 10;

export function QuotasLeft(props: { quotas: Quotas | null; balances: Balance[] | null }) {
	return (
		<Card icon="quotas" title={t("status.quotas.title")} aside={null}>
			<View>
				<If when={props.quotas}>
					{(quotas) => (
						<Each of={quotaServices(quotas())} key={({ name }) => name}>
							{(service) => <Service name={service().name} quotas={service().quotas} />}
						</Each>
					)}
				</If>
				<If when={props.balances}>
					{(balances) => (
						<Each of={balances()} key={({ currency }) => currency}>
							{(balance) => (
								<View class="flex-row items-baseline gap-3 border-t border-border py-2">
									<Text class="w-28 text-sm text-foreground">DeepSeek</Text>
									<Text class="text-sm font-semibold tabular-nums text-foreground">
										{moneyLabel(balance().amount, balance().currency)}
									</Text>
								</View>
							)}
						</Each>
					)}
				</If>
			</View>
		</Card>
	);
}

function Service(props: { name: string; quotas: Quota[] | null }) {
	return (
		<View class="gap-2 border-t border-border py-2 md:flex-row md:gap-3">
			<Text class="w-28 text-sm text-foreground">{props.name}</Text>
			<If when={props.quotas} else={<Note text={t("status.quotas.missing")} />}>
				{(quotas) => (
					<View class="flex-row gap-4 md:flex-1">
						<Each of={quotas()} key={({ period }) => period}>
							{(quota) => <QuotaMeter quota={quota()} />}
						</Each>
					</View>
				)}
			</If>
		</View>
	);
}

function QuotaMeter(props: { quota: Quota }) {
	return (
		<View class="flex-1 gap-1">
			<Meter
				name={t(`status.quotas.${props.quota.period}`)}
				value={`${props.quota.percentLeft}%`}
				percent={props.quota.percentLeft}
				low={props.quota.percentLeft <= LOW}
				stacked={false}
			/>
			<If when={props.quota.resetsAt}>{(at) => <Note text={resetLabel(at())} />}</If>
		</View>
	);
}
