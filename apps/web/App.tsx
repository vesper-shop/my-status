import { locale, mount, resource, Scroll, signal, View } from "nsh";
import { t } from "nsh/i18n";
import { Head } from "nsh/web";
import { type Admin, HALF_HOUR, known, refreshEvery } from "my-status-ui";
import { read } from "./api";
import { AboutPage } from "./pages/AboutPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StatusPage } from "./pages/StatusPage";
import { path } from "./shell/navigation";
import { restorePreferences } from "./shell/preferences";
import { TopBar } from "./shell/TopBar";
import type { Access, PanelName } from "./types";

const title = () => {
	if (path() === "/about") return t("page.about_title");
	return path() === "/settings" ? t("page.settings_title") : t("page.document_title");
};

function App() {
	const panel = signal<PanelName | null>(null);
	const editing = signal(false);
	const onStatus = () => path() !== "/about" && path() !== "/settings";
	const admin = resource(({ signal: abort }) => read<Admin | null>("/api/admin", abort));
	refreshEvery(HALF_HOUR, () => admin.refetch());
	const access = (): Access | null => {
		const current = admin();
		if (current === undefined) return null;
		return current === null ? "visitor" : "owner";
	};
	return (
		<Scroll class="flex-1 bg-background">
			<Head lang={locale()} title={title()} />
			<View class="mx-auto w-full max-w-[1088px] gap-6 px-4 pb-16 pt-4 md:px-6">
				<TopBar
					access={access()}
					editing={editing()}
					onOpen={onStatus() ? (name) => panel.set(name) : null}
					onEdit={() => editing.set(!editing())}
				/>
				<View web={{ element: "main" }}>
					<If when={path() === "/about"}>
						<AboutPage />
					</If>
					<If when={path() === "/settings"}>
						<SettingsPage admin={known(admin())} access={access()} onChange={() => admin.refetch()} />
					</If>
					<If when={onStatus()}>
						<StatusPage
							owner={access() === "owner"}
							editing={editing()}
							panel={panel()}
							onOpen={(name) => panel.set(name)}
							onClose={() => panel.set(null)}
						/>
					</If>
				</View>
			</View>
		</Scroll>
	);
}

// Before the first drawing, so the page does not flash in another theme or language.
await restorePreferences();
mount(App);
