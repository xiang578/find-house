interface Env {
	DB: D1Database;
	SYNC_TOKEN?: string;
}

type LocalDb = Record<string, any>;
type SnapshotRow = {
	db_json: string;
	updated_at: string;
	device_id: string | null;
};

const SNAPSHOT_ID = "default";
const MAP_KEYS = [
	"sites",
	"urls",
	"circles",
	"communities",
	"pricePoints",
	"activePoints",
	"overviews",
	"listings",
];

export default {
	async fetch(request, env): Promise<Response> {
		const url = new URL(request.url);

		if (request.method === "OPTIONS") {
			return withCors(new Response(null, { status: 204 }));
		}

		if (url.pathname === "/" || url.pathname === "/health") {
			return json({
				ok: true,
				service: "zhaofang-sync-api",
				hasD1: Boolean(env.DB),
				hasToken: Boolean(env.SYNC_TOKEN),
			});
		}

		if (url.pathname !== "/sync") {
			return json({ ok: false, message: "Not found" }, 404);
		}

		const auth = authorize(request, env);
		if (!auth.ok) {
			return json({ ok: false, message: auth.message }, auth.status);
		}

		await ensureSchema(env.DB);

		if (request.method === "GET") {
			const remoteDb = await readSnapshot(env.DB);
			return json({
				ok: true,
				data: {
					db: remoteDb,
					stats: getStats(remoteDb),
				},
			});
		}

		if (request.method !== "POST") {
			return json({ ok: false, message: "Method not allowed" }, 405);
		}

		const payload = await request.json().catch(() => null) as { db?: LocalDb; deviceId?: string } | null;
		if (!payload || !payload.db) {
			return json({ ok: false, message: "Missing db payload" }, 400);
		}

		const remoteDb = await readSnapshot(env.DB);
		const mergedDb = mergeDbs(remoteDb, payload.db);
		const updatedAt = new Date().toISOString();
		mergedDb.updatedAt = updatedAt;

		await writeSnapshot(env.DB, mergedDb, payload.deviceId || "");

		return json({
			ok: true,
			data: {
				db: mergedDb,
				updatedAt,
				stats: getStats(mergedDb),
			},
		});
	},
} satisfies ExportedHandler<Env>;

async function ensureSchema(db: D1Database) {
	await db.prepare(`
		CREATE TABLE IF NOT EXISTS sync_snapshots (
			id TEXT PRIMARY KEY,
			db_json TEXT NOT NULL,
			updated_at TEXT NOT NULL,
			device_id TEXT,
			created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
		)
	`).run();
}

async function readSnapshot(db: D1Database): Promise<LocalDb> {
	const row = await db.prepare(
		"SELECT db_json, updated_at, device_id FROM sync_snapshots WHERE id = ?1"
	).bind(SNAPSHOT_ID).first<SnapshotRow>();

	if (!row || !row.db_json) {
		return normalizeDb({});
	}

	try {
		const parsed = JSON.parse(row.db_json);
		return normalizeDb(parsed);
	} catch {
		return normalizeDb({});
	}
}

async function writeSnapshot(db: D1Database, localDb: LocalDb, deviceId: string) {
	await db.prepare(`
		INSERT INTO sync_snapshots (id, db_json, updated_at, device_id)
		VALUES (?1, ?2, ?3, ?4)
		ON CONFLICT(id) DO UPDATE SET
			db_json = excluded.db_json,
			updated_at = excluded.updated_at,
			device_id = excluded.device_id
	`).bind(
		SNAPSHOT_ID,
		JSON.stringify(localDb),
		localDb.updatedAt || new Date().toISOString(),
		deviceId || null,
	).run();
}

function authorize(request: Request, env: Env): { ok: true } | { ok: false; status: number; message: string } {
	if (!env.SYNC_TOKEN) {
		return { ok: false, status: 500, message: "SYNC_TOKEN is not configured" };
	}

	const header = request.headers.get("Authorization") || "";
	if (header === `Bearer ${env.SYNC_TOKEN}`) {
		return { ok: true };
	}

	return { ok: false, status: 401, message: "Unauthorized" };
}

function mergeDbs(baseDb: LocalDb, incomingDb: LocalDb): LocalDb {
	const base = normalizeDb(clone(baseDb));
	const incoming = normalizeDb(clone(incomingDb));
	const merged = normalizeDb({});

	merged.createdAt = earliestIso([base.createdAt, incoming.createdAt]);
	merged.updatedAt = latestIso([base.updatedAt, incoming.updatedAt]);

	for (const key of MAP_KEYS) {
		merged[key] = mergeMap(base[key], incoming[key]);
	}

	return merged;
}

function mergeMap(baseMap: Record<string, any>, incomingMap: Record<string, any>) {
	const result: Record<string, any> = { ...(baseMap || {}) };
	for (const [key, value] of Object.entries(incomingMap || {})) {
		if (!result[key] || isNewer(value, result[key])) {
			result[key] = value;
		}
	}
	return result;
}

function normalizeDb(db: LocalDb): LocalDb {
	const now = new Date().toISOString();
	db = db || {};
	db.version = 1;
	db.createdAt = db.createdAt || now;
	db.updatedAt = db.updatedAt || now;
	for (const key of MAP_KEYS) {
		db[key] = db[key] && typeof db[key] === "object" ? db[key] : {};
	}
	return db;
}

function isNewer(left: any, right: any) {
	return timeValue(itemTime(left)) >= timeValue(itemTime(right));
}

function itemTime(item: any) {
	item = item || {};
	return item.updatedAt || item.updateTime || item.createDate || item.firstSeenDate || "";
}

function timeValue(value: string) {
	const parsed = Date.parse(value || "");
	return Number.isNaN(parsed) ? 0 : parsed;
}

function getStats(db: LocalDb) {
	db = normalizeDb(db);
	return {
		sites: Object.keys(db.sites).length,
		communities: Object.keys(db.communities).length,
		pricePoints: Object.keys(db.pricePoints).length,
		activePoints: Object.keys(db.activePoints).length,
		overviews: Object.keys(db.overviews).length,
		listings: Object.keys(db.listings).length,
		updatedAt: db.updatedAt || "",
	};
}

function earliestIso(values: string[]) {
	const sorted = values.filter(Boolean).sort((a, b) => timeValue(a) - timeValue(b));
	return sorted[0] || new Date().toISOString();
}

function latestIso(values: string[]) {
	const sorted = values.filter(Boolean).sort((a, b) => timeValue(b) - timeValue(a));
	return sorted[0] || new Date().toISOString();
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value || {}));
}

function json(data: unknown, status = 200) {
	return withCors(Response.json(data, { status }));
}

function withCors(response: Response) {
	const headers = new Headers(response.headers);
	headers.set("Access-Control-Allow-Origin", "*");
	headers.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
	headers.set("Access-Control-Allow-Headers", "Authorization,Content-Type");
	headers.set("Access-Control-Max-Age", "86400");
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}
