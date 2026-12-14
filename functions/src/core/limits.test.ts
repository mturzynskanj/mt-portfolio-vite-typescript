import { beforeEach, describe, expect, it } from "vitest";
import {
  checkAndRecord,
  clientKey,
  dayBucket,
  hourBucket,
  type CounterStore,
} from "./limits";
import { GLOBAL_DAILY_LIMIT, PER_IP_HOURLY_LIMIT } from "./config";

const now = new Date("2026-10-16T14:30:00.000Z");

/** In-memory stand-in for the Firestore counter collection. */
const memoryStore = (seed: Record<string, number> = {}) => {
  const counts = new Map<string, number>(Object.entries(seed));
  const expiries = new Map<string, Date>();

  const store: CounterStore = {
    read: async (key) => counts.get(key) ?? null,
    write: async (key, count, expiresAt) => {
      counts.set(key, count);
      expiries.set(key, expiresAt);
    },
  };
  return { store, counts, expiries };
};

describe("clientKey", () => {
  it("is stable for the same IP and salt", () => {
    expect(clientKey("203.0.113.7", "s")).toBe(clientKey("203.0.113.7", "s"));
  });

  it("separates different IPs", () => {
    expect(clientKey("203.0.113.7", "s")).not.toBe(
      clientKey("203.0.113.8", "s"),
    );
  });

  it("changes with the salt, so keys are not portable between deployments", () => {
    expect(clientKey("203.0.113.7", "a")).not.toBe(
      clientKey("203.0.113.7", "b"),
    );
  });

  it("does not contain the raw IP", () => {
    expect(clientKey("203.0.113.7", "s")).not.toContain("203.0.113.7");
  });
});

describe("buckets", () => {
  it("buckets by UTC day and hour", () => {
    expect(dayBucket(now)).toBe("2026-10-16");
    expect(hourBucket(now)).toBe("2026-10-16T14");
  });

  it("rolls the hour bucket over", () => {
    expect(hourBucket(new Date("2026-10-16T15:00:00.000Z"))).toBe(
      "2026-10-16T15",
    );
  });
});

describe("checkAndRecord", () => {
  const clientId = clientKey("203.0.113.7", "salt");
  const dayKey = "day-2026-10-16";
  const ipKey = `ip-${clientId}-2026-10-16T14`;

  let fixture: ReturnType<typeof memoryStore>;

  beforeEach(() => {
    fixture = memoryStore();
  });

  it("allows and records a first request", async () => {
    const decision = await checkAndRecord(fixture.store, clientId, now);

    expect(decision).toEqual({ allowed: true });
    expect(fixture.counts.get(dayKey)).toBe(1);
    expect(fixture.counts.get(ipKey)).toBe(1);
  });

  it("allows requests up to the per-client limit", async () => {
    for (let i = 0; i < PER_IP_HOURLY_LIMIT; i += 1) {
      expect(await checkAndRecord(fixture.store, clientId, now)).toEqual({
        allowed: true,
      });
    }

    expect(await checkAndRecord(fixture.store, clientId, now)).toEqual({
      allowed: false,
      reason: "rate_limited",
    });
  });

  it("does not consume global quota when the client limit rejects", async () => {
    const seeded = memoryStore({ [ipKey]: PER_IP_HOURLY_LIMIT, [dayKey]: 5 });

    await checkAndRecord(seeded.store, clientId, now);

    expect(seeded.counts.get(dayKey)).toBe(5);
  });

  it("reports the daily cap in preference to the client limit", async () => {
    const seeded = memoryStore({
      [dayKey]: GLOBAL_DAILY_LIMIT,
      [ipKey]: PER_IP_HOURLY_LIMIT,
    });

    expect(await checkAndRecord(seeded.store, clientId, now)).toEqual({
      allowed: false,
      reason: "daily_cap_reached",
    });
  });

  it("stops every client once the site-wide cap is reached", async () => {
    const seeded = memoryStore({ [dayKey]: GLOBAL_DAILY_LIMIT });
    const other = clientKey("198.51.100.1", "salt");

    expect(await checkAndRecord(seeded.store, other, now)).toEqual({
      allowed: false,
      reason: "daily_cap_reached",
    });
  });

  it("isolates clients from each other's hourly quota", async () => {
    const other = clientKey("198.51.100.1", "salt");
    for (let i = 0; i < PER_IP_HOURLY_LIMIT; i += 1) {
      await checkAndRecord(fixture.store, clientId, now);
    }

    expect(await checkAndRecord(fixture.store, other, now)).toEqual({
      allowed: true,
    });
  });

  it("gives a throttled client a fresh allowance in the next hour", async () => {
    for (let i = 0; i < PER_IP_HOURLY_LIMIT; i += 1) {
      await checkAndRecord(fixture.store, clientId, now);
    }
    const nextHour = new Date("2026-10-16T15:00:00.000Z");

    expect(await checkAndRecord(fixture.store, clientId, nextHour)).toEqual({
      allowed: true,
    });
  });

  it("sets a TTL so counters are reaped rather than accumulating", async () => {
    await checkAndRecord(fixture.store, clientId, now);

    const expiry = fixture.expiries.get(dayKey);
    expect(expiry).toBeInstanceOf(Date);
    expect(expiry!.getTime()).toBeGreaterThan(now.getTime());
  });
});
