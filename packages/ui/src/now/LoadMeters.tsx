import { View } from "nsh";
import { Meter } from "../shared/Meter";
import type { Load } from "../types";
import { loadLabels } from "./labels";

const FULL = 90;

export function LoadMeters(props: { load: Load }) {
	return (
		<View class="flex-row gap-4 lg:shrink-0 lg:gap-5">
			<Each of={loadLabels(props.load)} key={({ name }) => name}>
				{(label) => (
					<View class="grow lg:w-32 lg:grow-0">
						<Meter
							name={label().name}
							value={label().value}
							percent={label().percent}
							low={label().percent >= FULL}
							stacked
						/>
					</View>
				)}
			</Each>
		</View>
	);
}
