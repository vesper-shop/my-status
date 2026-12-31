import { createServer } from "node:http";
import { json } from "node:stream/consumers";
import type { Decision } from "./types";

export const FEEDS_PORT = 8796;

const COLUMNS = "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE";

const rate = (currency: string, value: number) =>
	`EXR.D.${currency}.EUR.SP00.A,D,${currency},EUR,SP00,A,2026-12-28,${value}`;

const field = (number: number, ...parts: Uint8Array[]) => {
	const content = Buffer.concat(parts);
	return Buffer.concat([Buffer.from([(number << 3) | 2, content.length]), content]);
};
const value = (text: string) => field(4, field(1, Buffer.from(text)));

const MIDDLE = [0x80, 0x20];
const tile = field(
	3,
	Buffer.from([0x78, 2]),
	field(1, Buffer.from("place")),
	field(
		2,
		field(2, Buffer.from([0, 0, 1, 1])),
		Buffer.from([0x18, 1]),
		field(4, Buffer.from([9, ...MIDDLE, ...MIDDLE])),
	),
	field(3, Buffer.from("class")),
	field(3, Buffer.from("name")),
	value("city"),
	value("London"),
);

const memo = (id: string, createdAt: string) => ({ id, content: id, createdAt, visibility: "public" });

export class Feeds {
	working = true;
	decisions: Decision[] = [];

	#server = createServer(async (req, res) => {
		if (!this.working) return res.writeHead(500).end();
		if (String(req.url).startsWith("/rates"))
			return res.end([COLUMNS, rate("CNY", 7.1355), rate("GBP", 0.83538), rate("USD", 1.0677)].join("\n"));
		if (req.url === "/map")
			return res.end(JSON.stringify({ tiles: [`http://127.0.0.1:${FEEDS_PORT}/map/{z}/{x}/{y}`] }));
		if (String(req.url).startsWith("/memos/api/memos"))
			return res.end(
				JSON.stringify({
					memos: [memo("pinned", "2026-01-01T00:00:00.000Z"), memo("latest", "2026-12-01T00:00:00.000Z")],
				}),
			);
		if (String(req.url).startsWith("/moment/api/photos"))
			return res.end(
				JSON.stringify({
					photos: [{ id: "p", title: "Bridge", thumbnailUrl: "/api/photos/p/thumb", geo: { lat: 51.4563 } }],
				}),
			);
		if (String(req.url).startsWith("/map/10/")) return res.end(tile);
		if (req.url === "/ai/typesafe/jev") {
			const decision: Decision = Object(await json(req));
			this.decisions.push(decision);
			const answers = Object.entries(decision.input.state).map(([key, { merchant }]) => [
				key,
				{ type: "choice", choice: merchant === "Secret Cafe" ? "coffee" : "shopping", confidence: 0.9 },
			]);
			return res.end(JSON.stringify({ result: { answers: Object.fromEntries(answers) } }));
		}
		if (req.headers["cf-aig-authorization"] !== "Bearer gateway-token") return res.writeHead(401).end();
		if (req.url === "/gateway/default/custom-opencode/usage") {
			const window = { status: "ok", percent: 12.5, resetsAt: "2026-12-29T00:00:00.000Z" };
			return res.end(JSON.stringify({ usage: { rolling: window, weekly: window, monthly: window } }));
		}
		if (req.url === "/gateway/default/deepseek/user/balance")
			return res.end(
				JSON.stringify({
					balance_infos: [{ currency: "CNY", total_balance: "42.50", granted_balance: "9" }],
				}),
			);
		return res.writeHead(500).end();
	}).listen(FEEDS_PORT);

	close() {
		this.#server.close();
	}
}
