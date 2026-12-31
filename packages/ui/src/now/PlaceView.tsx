import { Canvas, Path2D, Text, token, View } from "nsh";
import { t } from "nsh/i18n";
import { SourceLink } from "../shared/SourceLink";
import type { PlaceMap } from "../types";

const LICENCE = "https://www.openstreetmap.org/copyright";

/** Without a map yet, the frame keeps its room. */
export function PlaceView(props: { map: PlaceMap | null }) {
	return (
		<View class="aspect-[3/2] w-full overflow-hidden rounded-[14px] border border-border bg-card">
			<If when={props.map}>{(map) => <Drawing map={map()} />}</If>
		</View>
	);
}

function Drawing(props: { map: PlaceMap }) {
	const label = () => {
		const { city } = props.map;
		return city === null ? t("status.place.near") : `${t("status.place.near")}, ${city.name}`;
	};
	return (
		<>
			<Canvas
				role="image"
				accessibilityLabel={label()}
				class="size-full"
				draw={(cx, { width: shown }) => {
					const { width, height, cellWidth, cellHeight, city, ...paths } = props.map;
					const scale = shown / width;
					cx.scale(scale, scale);
					cx.fillStyle = token("card");
					cx.fillRect(0, 0, width, height);
					const fill = (path: string, colour: string, alpha: number) => {
						cx.globalAlpha = alpha;
						cx.fillStyle = colour;
						cx.fill(new Path2D(path));
						cx.globalAlpha = 1;
					};
					const stroke = (path: string, colour: string, line: number) => {
						cx.strokeStyle = colour;
						cx.lineWidth = line;
						cx.stroke(new Path2D(path));
					};
					fill(paths.built, token("muted"), 1);
					fill(paths.green, token("sage"), 0.22);
					fill(paths.water, token("ash"), 0.6);
					stroke(paths.rivers, token("ash"), 5);
					stroke(paths.roads, token("input"), 3);
					stroke(paths.mainRoads, token("ash"), 5);

					const [left, top] = [(width - cellWidth) / 2, (height - cellHeight) / 2];
					cx.globalAlpha = 0.14;
					cx.fillStyle = token("clay");
					cx.fillRect(left, top, cellWidth, cellHeight);
					cx.globalAlpha = 1;
					cx.strokeStyle = token("clay");
					cx.lineWidth = 4;
					cx.strokeRect(left, top, cellWidth, cellHeight);

					if (city === null) return;
					cx.font = "600 42px system-ui";
					cx.textAlign = "center";
					cx.lineWidth = 10;
					cx.lineJoin = "round";
					cx.strokeStyle = token("card");
					cx.strokeText(city.name, city.x, city.y);
					cx.fillStyle = token("foreground");
					cx.fillText(city.name, city.x, city.y);
				}}
			/>
			<SourceLink
				href={LICENCE}
				label={null}
				class="absolute bottom-0 right-0 rounded-tl-md bg-card/80 px-1.5 py-0.5"
			>
				<Text class="text-[9px] text-muted-foreground">© OpenMapTiles © OpenStreetMap</Text>
			</SourceLink>
		</>
	);
}
