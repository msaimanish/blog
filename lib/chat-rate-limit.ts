// A rolling window per server instance. The total cap also bounds memory
// and limits bursts from clients that switch addresses.
const WINDOW_MS = 60_000;
const CLIENT_LIMIT = 10;
const TOTAL_LIMIT = 60;

export function createChatLimiter() {
  const recent: { client: string; time: number }[] = [];

  return function retryAfter(client: string, now = Date.now()) {
    while (recent.length && recent[0].time <= now - WINDOW_MS) recent.shift();
    const requests = recent.filter(entry => entry.client === client);
    const oldest = requests.length >= CLIENT_LIMIT ? requests[0]
      : recent.length >= TOTAL_LIMIT ? recent[0] : undefined;
    if (oldest) return Math.ceil((oldest.time + WINDOW_MS - now) / 1000);
    recent.push({ client, time: now });
    return 0;
  };
}
