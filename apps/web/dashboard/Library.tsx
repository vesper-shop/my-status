import { Scroll, Text, View } from "nsh";
import { Checkbox } from "nsh/base";
import { t } from "nsh/i18n";
import { Icon, IconButton, type Layout, Panel } from "my-status-ui";
import { focusClass } from "../shell/navigation";
import { defaultLayout, privateWidgets } from "./widgets";

export function Library(props: {
	open: boolean;
	layout: Layout;
	onChange: (layout: Layout) => void;
	onClose: () => void;
}) {
	return (
		<Panel open={props.open} title={t("widget.add")} onOpenChange={props.onClose}>
			<View class="flex-row items-center justify-between py-3 pl-5 pr-3">
				<Text role="header" class="text-base font-semibold text-foreground">
					{t("widget.add")}
				</Text>
				<IconButton icon="close" label={t("status.receipt.close")} onPress={props.onClose} />
			</View>
			<Scroll class="shrink" contentClass="px-3 pb-3">
				<Each of={defaultLayout}>
					{(widget) => (
						<Checkbox
							checked={props.layout.includes(widget())}
							onChange={({ checked }) => {
								const others = props.layout.filter((other) => other !== widget());
								props.onChange(checked ? [...others, widget()] : others);
							}}
							indicatorClass="hidden"
							class={`h-10 flex-row items-center gap-2 rounded-lg px-2 hover:bg-hover ${focusClass}`}
						>
							<Text class="text-sm text-foreground">{t(`widget.${widget()}`)}</Text>
							<If when={privateWidgets.includes(widget())}>
								<Icon name="lock" color="muted-foreground" />
							</If>
							<View class="grow" />
							<If when={props.layout.includes(widget())}>
								<Icon name="check" color="foreground" />
							</If>
						</Checkbox>
					)}
				</Each>
			</Scroll>
		</Panel>
	);
}
