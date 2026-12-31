import { Canvas, Path2D, token } from "nsh";
import {
	BedDouble,
	CalendarDays,
	Check,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	CircleCheck,
	Cloud,
	CloudFog,
	CloudLightning,
	CloudRain,
	Copy,
	Database,
	Dumbbell,
	ExternalLink,
	Eye,
	EyeOff,
	Footprints,
	Gauge,
	GitCommitHorizontal,
	GripVertical,
	HeartPulse,
	type IconNode,
	Images,
	Info,
	Languages,
	LayoutDashboard,
	ListTodo,
	Lock,
	LogIn,
	Moon,
	NotebookPen,
	Plus,
	PoundSterling,
	ReceiptText,
	RefreshCw,
	RotateCcw,
	Settings,
	ShoppingBag,
	Snowflake,
	Sun,
	UserRound,
	X,
} from "lucide";
import type { IconColor, IconName } from "../types";

const GRID = 24;

const icons: Record<IconName, IconNode> = {
	add: Plus,
	calendar: CalendarDays,
	check: Check,
	close: X,
	cloud: Cloud,
	contributions: GitCommitHorizontal,
	copy: Copy,
	drag: GripVertical,
	exercise: Dumbbell,
	eye: Eye,
	fog: CloudFog,
	health: HeartPulse,
	hidden: EyeOff,
	info: Info,
	language: Languages,
	layout: LayoutDashboard,
	less: ChevronUp,
	lock: Lock,
	memos: NotebookPen,
	moon: Moon,
	more: ChevronDown,
	next: ChevronRight,
	open: ExternalLink,
	photos: Images,
	pound: PoundSterling,
	previous: ChevronLeft,
	purchases: ShoppingBag,
	quotas: Gauge,
	rain: CloudRain,
	receipt: ReceiptText,
	restore: RotateCcw,
	settings: Settings,
	sign_in: LogIn,
	sleep: BedDouble,
	snow: Snowflake,
	sources: Database,
	status: CircleCheck,
	steps: Footprints,
	sun: Sun,
	sync: RefreshCw,
	thunder: CloudLightning,
	todos: ListTodo,
	user: UserRound,
};

// NSH ships no image files of a shared package, so the shapes are drawn.
export function Icon(props: { name: IconName; color: IconColor }) {
	return (
		<Canvas
			accessibilityElementsHidden
			class="size-4 shrink-0"
			draw={(cx, { width }) => {
				cx.scale(width / GRID, width / GRID);
				cx.lineWidth = 2;
				cx.lineCap = "round";
				cx.lineJoin = "round";
				cx.strokeStyle = token(props.color);
				for (const shape of icons[props.name]) cx.stroke(outline(shape));
			}}
		/>
	);
}

function outline([tag, attributes]: IconNode[number]): Path2D {
	const size = (name: string) => Number(attributes[name]);
	const path = new Path2D();
	switch (tag) {
		case "path":
			return new Path2D(String(attributes.d));
		case "circle":
			path.arc(size("cx"), size("cy"), size("r"), 0, 2 * Math.PI);
			return path;
		case "ellipse":
			path.ellipse(size("cx"), size("cy"), size("rx"), size("ry"), 0, 0, 2 * Math.PI);
			return path;
		case "line":
			path.moveTo(size("x1"), size("y1"));
			path.lineTo(size("x2"), size("y2"));
			return path;
		case "rect":
			path.roundRect(size("x"), size("y"), size("width"), size("height"), size("rx"));
			return path;
		default:
			throw new Error(`No drawing for ${tag}`);
	}
}
