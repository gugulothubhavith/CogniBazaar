import { deviceLabel } from "./device-label";

/**
 * These labels are what someone reads when deciding whether a signed-in session
 * is theirs, so mislabelling is a security problem rather than a cosmetic one:
 * an iPhone shown as "macOS" reads like the owner's laptop.
 */
describe("deviceLabel", () => {
  const UA = {
    iphone:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    ipad: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Safari/604.1",
    android:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
    windowsChrome:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
    windowsEdge:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0",
    macSafari:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
    linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0",
  };

  it("does not mistake an iPhone for a Mac", () => {
    // The iOS user agent literally contains "like Mac OS X".
    expect(deviceLabel(UA.iphone)).toBe("Safari on iPhone");
    expect(deviceLabel(UA.ipad)).toBe("Safari on iPad");
  });

  it("does not mistake an Android phone for Linux", () => {
    // The Android user agent literally contains "Linux".
    expect(deviceLabel(UA.android)).toBe("Chrome on Android");
  });

  it("prefers the most specific browser marker", () => {
    // Edge sends both "Chrome" and "Safari"; Chrome sends "Safari".
    expect(deviceLabel(UA.windowsEdge)).toBe("Edge on Windows");
    expect(deviceLabel(UA.windowsChrome)).toBe("Chrome on Windows");
  });

  it("labels desktop browsers", () => {
    expect(deviceLabel(UA.macSafari)).toBe("Safari on macOS");
    expect(deviceLabel(UA.linuxFirefox)).toBe("Firefox on Linux");
  });

  it("degrades rather than throwing on a missing or empty agent", () => {
    expect(deviceLabel(undefined)).toBe("Unknown device");
    expect(deviceLabel(null)).toBe("Unknown device");
    expect(deviceLabel("")).toBe("Unknown device");
    expect(deviceLabel("   ")).toBe("Unknown device");
  });

  it("still produces something for an unrecognised agent", () => {
    expect(deviceLabel("curl/8.4.0")).toBe("Browser on Device");
  });
});
