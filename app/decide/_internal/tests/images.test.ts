import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { checkUrl, fetchImage, isPublicAddress, shrink, type Get } from "../images";

describe("only public addresses", () => {
  test.each(["8.8.8.8", "151.101.1.140", "2606:4700::6810:84e5"])("allows %s", (address) =>
    expect(isPublicAddress(address)).toBe(true),
  );
  test.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.31.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "100.100.0.1",
    "0.0.0.0",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "::ffff:127.0.0.1",
    "64:ff9b::7f00:1",
    "2002:7f00:1::",
    "localhost",
  ])("refuses %s", (address) => expect(isPublicAddress(address)).toBe(false));

  test.each([
    "http://example.com/a.png",
    "https://user:pass@example.com/a.png",
    "https://example.com:8443/a.png",
    "https://127.0.0.1/a.png",
    "https://2130706433/a.png",
    "https://[::1]/a.png",
    "file:///etc/passwd",
  ])("refuses the link %s", (link) => expect(() => checkUrl(link)).toThrow());
});

// Noise does not compress, which makes it the worst case for size.
const noise = (width: number, height: number) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: "#888",
      noise: { type: "gaussian", mean: 128, sigma: 60 },
    },
  })
    .png()
    .toBuffer();

describe("shrinking", () => {
  test("even a hard image fits in one tool result", async () => {
    const small = await shrink(await noise(3000, 2000));
    expect(small.toString("base64").length).toBeLessThan(150_000);
    expect((await sharp(small).metadata()).format).toBe("webp");
  });

  test("never enlarges", async () => {
    const { width } = await sharp(await shrink(await noise(40, 30))).metadata();
    expect(width).toBe(40);
  });

  test("refuses what is not an image", async () => {
    await expect(shrink(Buffer.from("<html>hi</html>"))).rejects.toThrow();
  });
});

describe("redirects", () => {
  const image = noise(40, 30);
  const serve =
    (routes: Record<string, string>): Get =>
    async ({ href }) =>
      routes[href] ? { redirect: routes[href] } : { body: await image };

  test("are followed, relative ones too", async () => {
    const from = serve({ "https://a.com/1": "/2", "https://a.com/2": "https://b.com/3" });
    expect((await fetchImage("https://a.com/1", from)).length).toBeGreaterThan(0);
  });

  test("cannot lead to a link that would have been refused", async () => {
    const from = serve({ "https://a.com/1": "http://169.254.169.254/latest" });
    await expect(fetchImage("https://a.com/1", from)).rejects.toThrow("only plain https links");
  });

  test("do not go on forever", async () => {
    const from = serve({ "https://a.com/1": "https://a.com/1" });
    await expect(fetchImage("https://a.com/1", from)).rejects.toThrow("too many redirects");
  });
});
