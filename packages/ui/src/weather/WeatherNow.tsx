import { Text, View } from "nsh";
import { t } from "nsh/i18n";
import { Card, Note } from "../shared/Card";
import { clockLabel, temperatureLabel } from "../shared/format";
import { Icon } from "../shared/Icon";
import type { IconName, Sky, Weather } from "../types";
import { SourceLink } from "../shared/SourceLink";

const skies: Record<Sky, IconName> = {
	sun: "sun",
	moon: "moon",
	cloud: "cloud",
	fog: "fog",
	rain: "rain",
	snow: "snow",
	thunder: "thunder",
};

export function WeatherNow(props: { weather: Weather }) {
	const figures = () => {
		const { feelsLike, lowest, highest, humidity, windSpeed } = props.weather;
		return [
			{ name: t("status.weather.feels"), value: temperatureLabel(feelsLike) },
			{
				name: t("status.weather.range"),
				value: `${temperatureLabel(lowest)} / ${temperatureLabel(highest)}`,
			},
			{ name: t("status.weather.humidity"), value: `${humidity}%` },
			{ name: t("status.weather.wind"), value: `${windSpeed} km/h` },
		];
	};
	return (
		<Card
			icon={skies[props.weather.sky]}
			title={t("status.weather.title")}
			aside={
				<SourceLink href="https://open-meteo.com/" label={null} class="">
					<Note text="Open-Meteo" />
				</SourceLink>
			}
		>
			<View class="flex-row items-center gap-5">
				<View class="gap-1">
					<Text class="text-[28px] font-semibold leading-none tracking-tight tabular-nums text-foreground">
						{temperatureLabel(props.weather.temperature)}
					</Text>
					<Note text={t(`status.weather.sky.${props.weather.sky}`)} />
				</View>
				<View class="flex-1 gap-0.5">
					<Each of={figures()} key={({ name }) => name}>
						{(figure) => (
							<View class="flex-row justify-between gap-2">
								<Note text={figure().name} />
								<Text class="text-[13px] tabular-nums text-foreground">{figure().value}</Text>
							</View>
						)}
					</Each>
				</View>
			</View>
			<View class="grow flex-row items-end border-t border-border pt-3">
				<Each of={props.weather.hours} key={({ start }) => start}>
					{(hour) => (
						<View class="flex-1 items-center gap-1.5">
							<Text class="text-xs tabular-nums text-muted-foreground">{clockLabel(hour().start)}</Text>
							<Icon name={skies[hour().sky]} color="muted-foreground" />
							<Text class="text-xs tabular-nums text-foreground">{temperatureLabel(hour().temperature)}</Text>
						</View>
					)}
				</Each>
			</View>
		</Card>
	);
}
