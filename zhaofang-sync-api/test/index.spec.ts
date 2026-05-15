import {
	env,
	createExecutionContext,
	waitOnExecutionContext,
	SELF,
} from "cloudflare:test";
import { describe, it, expect } from "vitest";
import worker from "../src/index";

const IncomingRequest = Request<unknown, IncomingRequestCfProperties>;

describe("zhaofang sync worker", () => {
	it("responds to health checks (unit style)", async () => {
		const request = new IncomingRequest("http://example.com/health");
		const ctx = createExecutionContext();
		const response = await worker.fetch(request, env, ctx);
		await waitOnExecutionContext(ctx);

		expect(response.status).toBe(200);
		const body = await response.json() as { ok: boolean; service: string };
		expect(body.ok).toBe(true);
		expect(body.service).toBe("zhaofang-sync-api");
	});

	it("responds to health checks (integration style)", async () => {
		const response = await SELF.fetch("https://example.com/health");
		expect(response.status).toBe(200);
		const body = await response.json() as { ok: boolean; service: string };
		expect(body.ok).toBe(true);
		expect(body.service).toBe("zhaofang-sync-api");
	});
});
