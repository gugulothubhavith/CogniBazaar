import { describe, expect, it } from "vitest";
import {
  HEARTBEAT_MS,
  OFFLINE_AFTER_FAILURES,
  PROBE_BASE_MS,
  PROBE_MAX_MS,
  isMutation,
  isNetworkFailure,
  nextProbeDelay,
  resolveState,
} from "@/lib/connectivity-policy";

describe("resolveState", () => {
  it("trusts the browser immediately when it reports no link", () => {
    // navigator.onLine is never wrong about being *dis*connected, so there is
    // nothing to gain from probing first — that is a guaranteed failed request
    // and a slower offline screen.
    expect(resolveState({ browserOnline: false, apiReachable: null })).toBe("offline");
    expect(resolveState({ browserOnline: false, apiReachable: true })).toBe("offline");
  });

  it("does not trust the browser's claim to be online on its own", () => {
    // The case this exists for: a café wifi with a captive portal, or a router
    // whose uplink is down. The link is up, so navigator.onLine is true, and
    // every request still fails.
    expect(
      resolveState({
        browserOnline: true,
        apiReachable: false,
        consecutiveFailures: OFFLINE_AFTER_FAILURES,
      }),
    ).toBe("offline");
  });

  it("rides out a single failed probe without announcing an outage", () => {
    // An API restart or a deploy is exactly one failed probe. Reporting an
    // outage for each of those is crying wolf, and the earlier full-screen
    // version of this did precisely that during every rebuild.
    expect(
      resolveState({ browserOnline: true, apiReachable: false, consecutiveFailures: 1 }),
    ).toBe("checking");
  });

  it("declares offline once failures reach the threshold", () => {
    for (let n = OFFLINE_AFTER_FAILURES; n <= OFFLINE_AFTER_FAILURES + 5; n++) {
      expect({ n, state: resolveState({ browserOnline: true, apiReachable: false, consecutiveFailures: n }) })
        .toEqual({ n, state: "offline" });
    }
  });

  it("assumes the threshold is met when no count is supplied", () => {
    // Callers that do not track failures (tests, imperative one-offs) should get
    // the conservative answer rather than a silent "checking" that never resolves.
    expect(resolveState({ browserOnline: true, apiReachable: false })).toBe("offline");
  });

  it("waits rather than guessing before the first probe returns", () => {
    expect(resolveState({ browserOnline: true, apiReachable: null })).toBe("checking");
  });

  it("is online only when the API has actually answered", () => {
    expect(resolveState({ browserOnline: true, apiReachable: true })).toBe("online");
  });
});

describe("nextProbeDelay", () => {
  it("uses the slow heartbeat while healthy", () => {
    expect(nextProbeDelay(0)).toBe(HEARTBEAT_MS);
  });

  it("retries quickly on the first failure", () => {
    // Most outages are momentary; waiting the full heartbeat to notice recovery
    // makes a two-second blip feel like half a minute.
    expect(nextProbeDelay(1)).toBe(PROBE_BASE_MS);
  });

  it("backs off exponentially", () => {
    expect(nextProbeDelay(2)).toBe(PROBE_BASE_MS * 2);
    expect(nextProbeDelay(3)).toBe(PROBE_BASE_MS * 4);
    expect(nextProbeDelay(4)).toBe(PROBE_BASE_MS * 8);
  });

  it("caps the delay so recovery is still noticed during a long outage", () => {
    expect(nextProbeDelay(20)).toBe(PROBE_MAX_MS);
    expect(nextProbeDelay(1000)).toBe(PROBE_MAX_MS);
  });

  it("never returns a negative or zero delay, which would spin the loop", () => {
    for (let failures = 0; failures <= 40; failures++) {
      expect(nextProbeDelay(failures)).toBeGreaterThan(0);
    }
  });
});

describe("isMutation", () => {
  it("treats the safe verbs as reads", () => {
    for (const verb of ["GET", "HEAD", "OPTIONS", "get", "head"]) {
      expect({ verb, mutation: isMutation(verb) }).toEqual({ verb, mutation: false });
    }
  });

  it("treats everything that writes as a mutation", () => {
    for (const verb of ["POST", "PUT", "PATCH", "DELETE", "post", "patch"]) {
      expect({ verb, mutation: isMutation(verb) }).toEqual({ verb, mutation: true });
    }
  });

  it("defaults to GET when no method is given, matching fetch()", () => {
    expect(isMutation(undefined)).toBe(false);
  });
});

describe("isNetworkFailure", () => {
  it("counts a fetch TypeError as a lost connection", () => {
    // This is what fetch() rejects with when the request never reached a
    // server: DNS failure, refused connection, dropped link.
    expect(isNetworkFailure(new TypeError("Failed to fetch"))).toBe(true);
  });

  it("counts our own request timeout as a lost connection", () => {
    expect(isNetworkFailure(new DOMException("aborted", "AbortError"))).toBe(true);
    expect(isNetworkFailure(new DOMException("timed out", "TimeoutError"))).toBe(true);
  });

  it("does not treat a server-side error as an outage", () => {
    // A 500 means the API answered. Showing "check your connection" for it
    // sends the user to reboot their router while the real bug goes unreported.
    expect(isNetworkFailure(new Error("Request failed (500)"))).toBe(false);
    expect(isNetworkFailure({ status: 503 })).toBe(false);
    expect(isNetworkFailure(null)).toBe(false);
  });
});
