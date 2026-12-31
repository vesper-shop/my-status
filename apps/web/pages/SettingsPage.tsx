import { type JSX, openUrl, signal, Text, View } from "nsh";
import { Switch } from "nsh/base";
import { t } from "nsh/i18n";
import { type Admin, Card, type Section, sections } from "my-status-ui";
import { request } from "../api";
import { SignInLink } from "../shell/navigation";
import { PageTitle } from "../shell/PageTitle";
import type { Access } from "../types";
import { buttonClass, TextButton } from "../shell/TextButton";

export function SettingsPage(props: { admin: Admin | null; access: Access | null; onChange: () => void }) {
	return (
		<View class="mx-auto w-full max-w-xl gap-4">
			<PageTitle text={t("owner.settings")} />
			<If when={props.admin}>{(admin) => <Settings admin={admin()} onChange={props.onChange} />}</If>
			<If when={props.access === "visitor"}>
				<SignInLink label={null} class={`self-start ${buttonClass}`}>
					<Text class="text-[13px] font-medium text-foreground">{t("page.sign_in")}</Text>
				</SignInLink>
			</If>
		</View>
	);
}

function Settings(props: { admin: Admin; onChange: () => void }) {
	const failed = signal(false);
	const run = async (action: () => Promise<Response | void>) => {
		failed.set(false);
		await action().catch(() => failed.set(true));
		props.onChange();
	};
	const show = (section: Section, shown: boolean) => {
		const others = props.admin.hidden.filter((hidden) => hidden !== section);
		return run(() => request("PUT", "/api/hidden", shown ? others : [...others, section], null));
	};
	const connectMonzo = async () => {
		const url: string = await (await request("POST", "/api/monzo", null, null)).json();
		await openUrl(url);
	};
	return (
		<>
			<If when={failed()}>
				<Text role="alert" class="text-sm text-destructive">
					{t("owner.failed")}
				</Text>
			</If>
			<Card icon="eye" title={t("owner.public")} aside={null}>
				<View>
					<Each of={sections}>
						{(section) => (
							<Setting label={t(`owner.show.${section()}`)}>
								<Switch
									checked={!props.admin.hidden.includes(section())}
									onChange={({ checked }) => void show(section(), checked)}
									accessibilityLabel={t(`owner.show.${section()}`)}
									trackClass="w-9 rounded-full bg-input p-0.5 transition-colors checked:bg-live"
									thumbClass="size-4 rounded-full bg-white shadow-sm transition-transform checked:translate-x-4"
								/>
							</Setting>
						)}
					</Each>
				</View>
			</Card>
			<Card icon="user" title={t("owner.accounts")} aside={null}>
				<View>
					<Setting label={t(`owner.monzo.${props.admin.monzo}`)}>
						<If
							when={props.admin.monzo === "disconnected"}
							else={
								<TextButton
									label={t("owner.disconnect")}
									onPress={() => void run(() => request("DELETE", "/api/monzo", null, null))}
								/>
							}
						>
							<TextButton label={t("owner.connect")} onPress={() => void run(connectMonzo)} />
						</If>
					</Setting>
					<Setting label={t("owner.signed_in")}>
						<TextButton
							label={t("owner.sign_out")}
							onPress={() => void run(() => request("POST", "/auth/sign-out", null, null))}
						/>
					</Setting>
				</View>
			</Card>
		</>
	);
}

function Setting(props: { label: string; children: JSX.Element }) {
	return (
		<View class="min-h-12 flex-row items-center gap-3 border-t border-border py-2">
			<Text class="flex-1 text-sm text-foreground">{props.label}</Text>
			{props.children}
		</View>
	);
}
