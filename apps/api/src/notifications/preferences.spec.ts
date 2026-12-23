import {
  DEFAULT_PREFERENCES,
  decideSend,
  formatMinute,
  inQuietHours,
  localMinutes,
} from "./preferences";

describe("inQuietHours", () => {
  const start = 22 * 60; // 22:00
  const end = 7 * 60; // 07:00

  it("covers a window that wraps midnight", () => {
    // The bug this guards: a naive start <= m && m < end comparison is false
    // for the whole night, so quiet hours would silently never apply.
    expect(inQuietHours(23 * 60, start, end)).toBe(true);
    expect(inQuietHours(2 * 60, start, end)).toBe(true);
    expect(inQuietHours(6 * 60 + 59, start, end)).toBe(true);
  });

  it("excludes the daytime", () => {
    expect(inQuietHours(12 * 60, start, end)).toBe(false);
    expect(inQuietHours(7 * 60, start, end)).toBe(false);
    expect(inQuietHours(21 * 60 + 59, start, end)).toBe(false);
  });

  it("is inclusive of the start and exclusive of the end", () => {
    expect(inQuietHours(start, start, end)).toBe(true);
    expect(inQuietHours(end, start, end)).toBe(false);
  });

  it("handles a same-day window", () => {
    expect(inQuietHours(10 * 60, 9 * 60, 17 * 60)).toBe(true);
    expect(inQuietHours(18 * 60, 9 * 60, 17 * 60)).toBe(false);
  });

  it("treats an empty window as never quiet", () => {
    expect(inQuietHours(300, 600, 600)).toBe(false);
  });
});

describe("localMinutes", () => {
  it("converts to the user's timezone", () => {
    // 18:30 UTC is 00:00 the next day in Kolkata (+5:30).
    expect(localMinutes(new Date("2026-08-17T18:30:00Z"), "Asia/Kolkata")).toBe(0);
    expect(localMinutes(new Date("2026-08-17T12:00:00Z"), "Asia/Kolkata")).toBe(17 * 60 + 30);
  });

  it("falls back to UTC on a nonsense timezone rather than throwing", () => {
    // A bad timezone in a preference row must not stop a message going out.
    expect(localMinutes(new Date("2026-08-17T12:00:00Z"), "Not/AZone")).toBe(12 * 60);
  });
});

describe("decideSend", () => {
  const allOff = {
    emailEnabled: false,
    smsEnabled: false,
    pushEnabled: false,
    whatsappEnabled: false,
    inAppEnabled: false,
  };

  describe("security messages", () => {
    it("are sent even when every channel is switched off", () => {
      // The most important assertion here: suppressing a sign-in code because
      // somebody unticked "email" would lock them out of their own account.
      expect(
        decideSend({ channel: "email", messageClass: "security", preferences: allOff }),
      ).toEqual({ allowed: true });
    });

    it("are sent inside quiet hours", () => {
      expect(
        decideSend({
          channel: "email",
          messageClass: "security",
          preferences: { quietHoursEnabled: true },
          now: new Date("2026-08-17T18:00:00Z"), // 23:30 Kolkata
        }),
      ).toEqual({ allowed: true });
    });
  });

  describe("channel preferences", () => {
    it("suppresses a channel the user switched off", () => {
      const d = decideSend({
        channel: "sms",
        messageClass: "transactional",
        preferences: { smsEnabled: false },
      });
      expect(d.allowed).toBe(false);
      expect(d.allowed === false && d.reason).toMatch(/sms/);
    });

    it("allows a channel the user left on", () => {
      expect(
        decideSend({ channel: "email", messageClass: "transactional", preferences: { emailEnabled: true } }),
      ).toEqual({ allowed: true });
    });

    it("applies defaults when the user has never set preferences", () => {
      // A brand-new account must still receive its order confirmations.
      expect(decideSend({ channel: "email", messageClass: "transactional", preferences: null })).toEqual({
        allowed: true,
      });
      // …but not the channels that are off by default.
      expect(
        decideSend({ channel: "whatsapp", messageClass: "transactional", preferences: null }).allowed,
      ).toBe(false);
    });
  });

  describe("topic preferences", () => {
    it("suppresses a topic the user switched off", () => {
      expect(
        decideSend({
          channel: "email",
          messageClass: "marketing",
          topic: "deals",
          preferences: { dealsTopic: false },
        }).allowed,
      ).toBe(false);
    });

    it("has no opt-out for account messages", () => {
      // Somebody must always learn that their password changed.
      expect(
        decideSend({
          channel: "email",
          messageClass: "transactional",
          topic: "account",
          preferences: DEFAULT_PREFERENCES,
        }),
      ).toEqual({ allowed: true });
    });
  });

  describe("quiet hours", () => {
    const quiet = { quietHoursEnabled: true, timezone: "Asia/Kolkata" };

    it("holds marketing back at night", () => {
      const d = decideSend({
        channel: "push",
        messageClass: "marketing",
        topic: "deals",
        preferences: quiet,
        now: new Date("2026-08-17T18:00:00Z"), // 23:30 Kolkata
      });
      expect(d.allowed).toBe(false);
      expect(d.allowed === false && "deferUntilMinute" in d && d.deferUntilMinute).toBe(7 * 60);
    });

    it("lets transactional messages through at night", () => {
      // An order-shipped notice at 23:00 is wanted; a discount push is not.
      expect(
        decideSend({
          channel: "push",
          messageClass: "transactional",
          topic: "orders",
          preferences: quiet,
          now: new Date("2026-08-17T18:00:00Z"),
        }),
      ).toEqual({ allowed: true });
    });

    it("lets marketing through during the day", () => {
      expect(
        decideSend({
          channel: "push",
          messageClass: "marketing",
          topic: "deals",
          preferences: quiet,
          now: new Date("2026-08-17T06:00:00Z"), // 11:30 Kolkata
        }),
      ).toEqual({ allowed: true });
    });

    it("ignores quiet hours when the user has not enabled them", () => {
      expect(
        decideSend({
          channel: "push",
          messageClass: "marketing",
          topic: "deals",
          preferences: { quietHoursEnabled: false },
          now: new Date("2026-08-17T18:00:00Z"),
        }),
      ).toEqual({ allowed: true });
    });
  });
});

describe("formatMinute", () => {
  it("formats as 24-hour time", () => {
    expect(formatMinute(0)).toBe("00:00");
    expect(formatMinute(7 * 60)).toBe("07:00");
    expect(formatMinute(22 * 60 + 30)).toBe("22:30");
    expect(formatMinute(23 * 60 + 59)).toBe("23:59");
  });

  it("wraps rather than producing an impossible time", () => {
    expect(formatMinute(1440)).toBe("00:00");
    expect(formatMinute(-60)).toBe("23:00");
  });
});
