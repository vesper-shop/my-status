import { type JSX, openUrl } from "nsh";
import { Link } from "nsh/base";

export function SourceLink(props: {
	href: string;
	label: string | null;
	class: string;
	children: JSX.Element;
}) {
	return (
		<Link
			href={props.href}
			openWith="app"
			accessibilityLabel={props.label}
			onOpen={({ href }) => void openUrl(href)}
			class={`hover:underline focus-visible:outline-2 focus-visible:outline-ring ${props.class}`}
		>
			{props.children}
		</Link>
	);
}
