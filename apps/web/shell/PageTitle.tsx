import { Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Icon, iconButtonClass } from "my-status-ui";
import { PageLink } from "./navigation";

export function PageTitle(props: { text: string }) {
	return (
		<View class="-ml-2 flex-row items-center gap-1">
			<PageLink href="/" label={t("page.back")} class={iconButtonClass}>
				<Icon name="previous" color="foreground" />
			</PageLink>
			<Text role="header" accessibilityLevel={1} class="text-2xl font-semibold text-foreground">
				{props.text}
			</Text>
		</View>
	);
}
