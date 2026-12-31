import { colorScheme, Image, Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Icon, IconButton, iconButtonClass, type Language } from "my-status-ui";
import avatar from "../images/avatar.webp";
import type { Access, PanelName } from "../types";
import { PageLink, SignInLink } from "./navigation";
import { nextLanguage, nextTheme, switchLanguage, switchTheme } from "./preferences";

// Each in its own language, for whoever cannot read the one that shows.
const languageNames: Record<Language, string> = { en: "English", zh: "中文", ja: "日本語" };

export function TopBar(props: {
	access: Access | null;
	editing: boolean;
	onOpen: ((panel: PanelName) => void) | null;
	onEdit: () => void;
}) {
	return (
		<View role="navigation" class="flex-row items-center gap-0.5">
			<PageLink
				href="/"
				label={t("page.title")}
				class="flex-row items-center gap-2.5 rounded-md hover:opacity-75"
			>
				<Image src={avatar} accessibilityElementsHidden class="size-7 rounded-full" />
				<Text
					class="text-[15px] font-semibold text-foreground"
					classList={{ "hidden sm:flex": props.access === "owner" }}
				>
					{t("page.title")}
				</Text>
			</PageLink>
			<View class="grow" />
			<If when={props.onOpen}>
				{(open) => (
					<>
						<If when={props.access === "owner"}>
							<IconButton
								icon={props.editing ? "check" : "layout"}
								label={t(props.editing ? "widget.done" : "widget.edit")}
								onPress={props.onEdit}
							/>
						</If>
						<IconButton icon="calendar" label={t("page.calendar")} onPress={() => open()("calendar")} />
						<IconButton icon="receipt" label={t("page.share")} onPress={() => open()("receipt")} />
					</>
				)}
			</If>
			<PageLink href="/about" label={t("page.about")} class={iconButtonClass}>
				<Icon name="info" color="foreground" />
			</PageLink>
			<IconButton
				icon="language"
				label={t("page.switch", { to: languageNames[nextLanguage()] })}
				onPress={switchLanguage}
			/>
			<IconButton
				icon={colorScheme() === "dark" ? "moon" : "sun"}
				label={t("page.switch", { to: t(`page.theme.${nextTheme()}`) })}
				onPress={switchTheme}
			/>
			<If when={props.access === "owner"}>
				<PageLink href="/settings" label={t("owner.settings")} class={iconButtonClass}>
					<Icon name="settings" color="foreground" />
				</PageLink>
			</If>
			<If when={props.access === "visitor"}>
				<SignInLink label={t("page.sign_in")} class={iconButtonClass}>
					<Icon name="sign_in" color="foreground" />
				</SignInLink>
			</If>
		</View>
	);
}
