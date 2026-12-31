import { Image, View } from "nsh";
import { t } from "nsh/i18n";
import { Card } from "../shared/Card";
import type { Photo } from "../types";
import { SourceLink } from "../shared/SourceLink";

export function Moment(props: { photos: Photo[] }) {
	return (
		<Card icon="photos" title={t("status.moment.title")} aside={null}>
			<View class="grid grid-cols-3 gap-2">
				<Each of={props.photos} key={({ url }) => url}>
					{(photo) => (
						<SourceLink href={photo().url} label={photo().title} class="rounded-md hover:opacity-85">
							<Image
								src={photo().thumbnail}
								accessibilityElementsHidden
								class="aspect-[3/2] w-full rounded-md bg-muted object-cover"
							/>
						</SourceLink>
					)}
				</Each>
			</View>
		</Card>
	);
}
