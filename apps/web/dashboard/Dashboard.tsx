import { type JSX, Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Icon, IconButton, type Layout, Note, type Widget } from "my-status-ui";
import { moved } from "./layout";
import { widgetClass } from "./widgets";

export function Dashboard(props: {
	layout: Layout;
	editing: boolean;
	filled: (widget: Widget) => boolean;
	draw: (widget: Widget) => JSX.Element;
	onChange: (layout: Layout) => void;
}) {
	const shown = () => (props.editing ? props.layout : props.layout.filter(props.filled));
	return (
		<View class="flex-row flex-wrap gap-3">
			<Each of={shown()} key={(widget) => widget}>
				{(widget) => (
					<View
						dragValue={props.editing ? widget() : null}
						dragPreview={<Preview widget={widget()} />}
						canDrop={(value) => value !== widget()}
						onDrop={({ value }) => {
							const dragged = props.layout.find((other) => other === value);
							if (dragged === undefined) return;
							props.onChange(moved(props.layout, dragged, props.layout.indexOf(widget())));
						}}
						class={`rounded-[14px] data-dragging:opacity-40 data-drag-over:outline-2 data-drag-over:outline-clay ${widgetClass[widget()]}`}
						classList={{
							"min-w-0": !props.editing,
							"min-w-[190px] gap-1 border border-dashed border-input p-1": props.editing,
						}}
					>
						<If when={props.editing}>
							<Handle widget={widget()} layout={props.layout} onChange={props.onChange} />
						</If>
						<View class="grow" classList={{ "pointer-events-none": props.editing }}>
							<If when={props.filled(widget())} else={<Empty />}>
								{props.draw(widget())}
							</If>
						</View>
					</View>
				)}
			</Each>
		</View>
	);
}

function Handle(props: { widget: Widget; layout: Layout; onChange: (layout: Layout) => void }) {
	const index = () => props.layout.indexOf(props.widget);
	return (
		<View class="cursor-grab flex-row items-center pl-2">
			<Icon name="drag" color="muted-foreground" />
			<Text class="shrink grow truncate px-1.5 text-[13px] font-medium text-foreground">
				{t(`widget.${props.widget}`)}
			</Text>
			<If when={index() > 0}>
				<IconButton
					icon="previous"
					label={t("widget.earlier")}
					onPress={() => props.onChange(moved(props.layout, props.widget, index() - 1))}
				/>
			</If>
			<If when={index() < props.layout.length - 1}>
				<IconButton
					icon="next"
					label={t("widget.later")}
					onPress={() => props.onChange(moved(props.layout, props.widget, index() + 1))}
				/>
			</If>
			<IconButton
				icon="close"
				label={t("widget.remove", { name: t(`widget.${props.widget}`) })}
				onPress={() => props.onChange(props.layout.filter((other) => other !== props.widget))}
			/>
		</View>
	);
}

function Preview(props: { widget: Widget }) {
	return (
		<View class="rounded-md bg-primary px-3 py-1.5">
			<Text class="text-[13px] text-primary-foreground">{t(`widget.${props.widget}`)}</Text>
		</View>
	);
}

function Empty() {
	return (
		<View class="grow items-center justify-center rounded-[14px] border border-border bg-card p-4">
			<Note text={t("widget.empty")} />
		</View>
	);
}
