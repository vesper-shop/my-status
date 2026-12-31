import { Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Card } from "../shared/Card";
import { dayLabel, localDate } from "../shared/format";
import type { Memo } from "../types";
import { SourceLink } from "../shared/SourceLink";

export function Memos(props: { memos: Memo[] }) {
	return (
		<Card icon="memos" title={t("status.memos.title")} aside={null}>
			<View>
				<Each of={props.memos} key={({ url }) => url}>
					{(memo) => (
						<SourceLink
							href={memo().url}
							label={null}
							class="flex-row items-baseline gap-3 border-t border-border py-2"
						>
							<Text class="w-20 text-[13px] tabular-nums text-muted-foreground">
								{dayLabel(localDate(Date.parse(memo().createdAt)))}
							</Text>
							<Text class="flex-1 text-sm text-foreground" style={{ numberOfLines: 2 }}>
								{memo().content.replaceAll(/\s+/g, " ")}
							</Text>
						</SourceLink>
					)}
				</Each>
			</View>
		</Card>
	);
}
