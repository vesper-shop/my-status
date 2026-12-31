import { resource, Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Card, dayLabel, FIVE_MINUTES, Icon, Note, refreshEvery, type Todo } from "my-status-ui";
import { read } from "../api";

export function Todos() {
	const todos = resource(({ signal: abort }) => read<Todo[]>("/api/todos", abort));
	refreshEvery(FIVE_MINUTES, () => todos.refetch());
	return (
		<Card icon="lock" title={t("widget.todos")} aside={null}>
			<If when={todos()}>
				{(known) => (
					<If when={known().length > 0} else={<Note text={t("owner.no_todos")} />}>
						<View class="md:flex-row md:flex-wrap md:gap-x-6">
							<Each of={known()}>
								{(todo) => (
									<View class="flex-row items-center gap-3 border-t border-border py-1.5 md:grow md:basis-[46%]">
										<Text class="w-20 text-[13px] tabular-nums text-muted-foreground">
											{dayLabel(todo().date)}
										</Text>
										<Text
											class="flex-1 truncate text-sm"
											classList={{
												"text-muted-foreground line-through": todo().completed,
												"text-foreground": !todo().completed,
											}}
										>
											{todo().text}
										</Text>
										<If when={todo().completed}>
											<Icon name="check" color="muted-foreground" />
										</If>
									</View>
								)}
							</Each>
						</View>
					</If>
				)}
			</If>
		</Card>
	);
}
