// Fetches an image for the app, which a host's sandbox will not let load one
// from the web itself. The endpoint is public, so this only ever reads images
// from public addresses, and only ever returns a picture it drew again itself.

import dns from "node:dns";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import sharp from "sharp";

const TIMEOUT = 8_000;
const MAX_REDIRECTS = 3;
const MAX_DOWNLOAD = 15 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
// Claude keeps tool results over about 150,000 characters away from the app.
// Base64 adds a third.
const MAX_RESULT = 105_000;

// ---- Public addresses only -----------------------------------------------------

const reserved = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  reserved.addSubnet(network, prefix, "ipv4");
}
// Inside the public range, but reserved or able to wrap a private address.
for (const [network, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
] as const) {
  reserved.addSubnet(network, prefix, "ipv6");
}
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return !reserved.check(address, "ipv4");
  if (version === 6) return publicV6.check(address, "ipv6") && !reserved.check(address, "ipv6");
  return false;
}

// Checks the very address the socket is about to use, so a name cannot pass
// the check and then resolve to somewhere else.
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    const first = addresses?.[0];
    if (error || !first) return callback(error ?? new Error("no address"), "", 0);
    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new Error("not a public address"), "", 0);
    }
    return options.all ? callback(null, addresses) : callback(null, first.address, first.family);
  });
};

export function checkUrl(value: string, base?: string): URL {
  const url = new URL(value, base);
  if (url.protocol !== "https:" || url.port || url.username || url.password) {
    throw new Error("only plain https links");
  }
  // An address in the URL would skip the lookup above.
  if (isIP(url.hostname.replace(/^\[|\]$/g, ""))) throw new Error("only named hosts");
  return url;
}

// ---- Download ------------------------------------------------------------------

export type Reply = { body: Buffer } | { redirect: string };
export type Get = (url: URL, signal: AbortSignal) => Promise<Reply>;

const get: Get = (url, signal) =>
  new Promise((resolve, reject) => {
    const headers = { accept: "image/*", "user-agent": "decide-image/1.0" };
    const request = https.get(url, { lookup: publicLookup, signal, headers }, (response) => {
      const { statusCode = 0, headers: got } = response;
      if (statusCode >= 300 && statusCode < 400 && got.location) {
        response.destroy();
        return resolve({ redirect: got.location });
      }
      if (statusCode !== 200) {
        response.destroy();
        return reject(new Error(`status ${statusCode}`));
      }
      const chunks: Buffer[] = [];
      let size = 0;
      response.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > MAX_DOWNLOAD) response.destroy(new Error("too large"));
        else chunks.push(chunk);
      });
      response.on("end", () => resolve({ body: Buffer.concat(chunks) }));
      response.on("error", reject);
    });
    request.on("error", reject);
  });

// ---- Shrink --------------------------------------------------------------------

const ATTEMPTS = [
  { side: 1400, quality: 80 },
  { side: 1100, quality: 72 },
  { side: 800, quality: 64 },
  { side: 500, quality: 50 },
];

export async function shrink(image: Buffer): Promise<Buffer> {
  for (const { side, quality } of ATTEMPTS) {
    // oxlint-disable-next-line no-await-in-loop -- each try only runs if the last was too big
    const smaller = await sharp(image, { limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize({ width: side, height: side, fit: "inside", withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    if (smaller.length <= MAX_RESULT) return smaller;
  }
  throw new Error("could not make it small enough");
}

export async function fetchImage(link: string, from: Get = get): Promise<Buffer> {
  const signal = AbortSignal.timeout(TIMEOUT);
  let url = checkUrl(link);
  for (let hops = 0; hops <= MAX_REDIRECTS; hops += 1) {
    // oxlint-disable-next-line no-await-in-loop -- redirects are followed one at a time
    const reply = await from(url, signal);
    if ("body" in reply) return shrink(reply.body);
    url = checkUrl(reply.redirect, url.href);
  }
  throw new Error("too many redirects");
}
