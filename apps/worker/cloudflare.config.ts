import { bindings, defineConfig, exports, triggers } from "cf/config";

export default defineConfig((ctx) => {
	const services =
		ctx.mode === "test"
			? {
					auth: "http://127.0.0.1:8797",
					monzoApi: "http://127.0.0.1:8799",
					monzoAuth: "http://127.0.0.1:8799",
					rates: "http://127.0.0.1:8796/rates",
					map: "http://127.0.0.1:8796/map",
					memos: "http://127.0.0.1:8796/memos",
					moment: "http://127.0.0.1:8796/moment",
				}
			: {
					auth: "https://auth.yiming1234.cn/api/auth",
					monzoApi: "https://api.monzo.com",
					monzoAuth: "https://auth.monzo.com",
					rates: "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP+CNY.EUR.SP00.A",
					map: "https://tiles.openfreemap.org/planet",
					memos: "https://memos.kawa.ee",
					moment: "https://moment.kawa.ee",
				};
	// A declared secret blocks the deploy until it is set, and each of these serves only one feature.
	const secrets =
		ctx.mode === "production"
			? {}
			: {
					CF_AIG_TOKEN: bindings.secret(),
					MONZO_CLIENT_ID: bindings.secret(),
					MONZO_CLIENT_SECRET: bindings.secret(),
				};
	return {
		worker: {
			name: "my-status",
			compatibilityDate: "2026-12-01",
			entrypoint: ctx.mode === "test" ? "./tests/entry.js" : "./build/index.js",
			domains: ["status.kawa.ee"],
			workersDev: false,
			previewUrls: false,
			assets: {
				runWorkerFirst: ["/api/*", "!/api/openapi.json", "/monzo/*", "/auth/*"],
			},
			triggers: [triggers.scheduled({ schedule: "*/10 * * * *" })],
			observability: {
				redactQueryString: true,
				logs: { enabled: true, invocationLogs: false },
				traces: { enabled: true },
				issues: { enabled: true },
			},
			env: {
				ASSETS: bindings.assets(),
				DB: bindings.d1({ name: "my-status" }),
				LIVE: bindings.durableObject({ exportName: "Live", worker: "my-status" }),
				TIMEZONE: bindings.text("Europe/London"),
				AUTH: bindings.text(services.auth),
				OWNER_ID: bindings.text("H28WOLHjZncQc43RDsdqapZN1CuP5war"),
				MONZO_API: bindings.text(services.monzoApi),
				MONZO_AUTH: bindings.text(services.monzoAuth),
				RATES: bindings.text(services.rates),
				MAP: bindings.text(services.map),
				MEMOS: bindings.text(services.memos),
				MOMENT: bindings.text(services.moment),
				...(ctx.mode === "test" ? {} : { AI: bindings.ai({ dev: { remote: true } }) }),
				...secrets,
			},
			exports: { Live: exports.durableObject({ storage: "sqlite" }) },
		},
	};
});
