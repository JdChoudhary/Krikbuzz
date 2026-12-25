export function supportsPush() {
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function toBase64Url(value: string) {
  return value.trim().replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeVapidKey(publicKey: string): Uint8Array<ArrayBuffer> {
  const normalized = toBase64Url(publicKey);
  if (!/^[A-Za-z0-9_-]{87}$/.test(normalized)) {
    throw new Error("Invalid VAPID public key format.");
  }
  const padded = normalized.replace(/-/g, "+").replace(/_/g, "/") + "=";
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes.length !== 65 || bytes[0] !== 4) {
    throw new Error("Invalid VAPID public key bytes.");
  }
  return bytes;
}

function sameKey(existing: ArrayBuffer | null, expected: Uint8Array) {
  if (!existing || existing.byteLength !== expected.byteLength) return false;
  const actual = new Uint8Array(existing);
  return expected.every((byte, index) => actual[index] === byte);
}

export function toDevice(subscription: PushSubscription) {
  const keys = subscription.toJSON().keys;
  if (!keys?.auth || !keys.p256dh) throw new Error("Missing device keys");
  return {
    endpoint: subscription.endpoint,
    auth: toBase64Url(keys.auth),
    p256dh: toBase64Url(keys.p256dh),
  };
}

export async function getPushManager() {
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return (await navigator.serviceWorker.ready).pushManager;
}

export async function enableDevice(publicKey: string) {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return null;
  const applicationServerKey = decodeVapidKey(publicKey);
  const manager = await getPushManager();
  let subscription = await manager.getSubscription();
  if (subscription && !sameKey(subscription.options.applicationServerKey, applicationServerKey)) {
    await subscription.unsubscribe().catch(() => {});
    subscription = null;
  }
  subscription ??= await manager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });
  return toDevice(subscription);
}

export function describePushError(error: unknown, fallback: string) {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : "";
  if (name === "AbortError" && /push service/i.test(message)) {
    return "Push service is unavailable. In Brave, enable 'Use Google services for push messaging' in brave://settings/privacy, then reload and try again.";
  }
  if (name === "NotAllowedError") {
    return "Notifications are blocked in your browser. Allow them in site settings and try again.";
  }
  if (name === "NotSupportedError") {
    return "Push notifications are not supported in this browser.";
  }
  if (
    name === "InvalidAccessError" ||
    name === "InvalidCharacterError" ||
    /vapid public key|applicationserverkey/i.test(message)
  ) {
    return "Push key configuration is invalid. Check VAPID_PUBLIC_KEY on the server.";
  }
  if (
    /another account|unsupported push provider|push unavailable|match has ended|match not found|missing device keys/i.test(
      message,
    )
  ) {
    return message;
  }
  return fallback;
}
