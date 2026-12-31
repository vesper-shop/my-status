import type { Layout, Section } from "my-status-ui";
import type { Method } from "./types";

export async function request(
	method: Method,
	path: string,
	body: Section[] | Layout | null,
	signal: AbortSignal | null,
) {
	const response = await fetch(path, {
		method,
		body: body === null ? null : JSON.stringify(body),
		signal,
	});
	if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
	return response;
}

export async function read<Answer>(path: string, signal: AbortSignal): Promise<Answer> {
	return (await request("GET", path, null, signal)).json();
}
