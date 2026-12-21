// Topic subscriptions for the /stream WebSocket.
//
// Clients that do not ask for topics keep receiving every event, so older
// browser tabs keep working. A client can narrow its feed in two ways:
//   - query string on connect: /stream?topics=prices
//   - message after connect:   { type: 'subscribe', payload: { topics: ['prices'] } }
// Unknown topic names are ignored. An empty topic list receives no topic events.

export const WS_TOPICS = ['prices', 'dashboard', 'signals', 'notifications'] as const;
export type WsTopic = (typeof WS_TOPICS)[number];

const EVENT_TOPIC: Record<string, WsTopic> = {
  prices: 'prices',
  dashboard: 'dashboard',
  signal: 'signals',
  signalClosed: 'signals',
  executionSignal: 'signals',
  executionSignalClosed: 'signals',
  notification: 'notifications',
  notificationsCleared: 'notifications'
};

const clientTopics = new WeakMap<object, Set<WsTopic>>();

export function parseTopics(value: unknown): Set<WsTopic> {
  const list: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [];
  const known = new Set<string>(WS_TOPICS);
  const topics = new Set<WsTopic>();
  for (const item of list) {
    const name = String(item ?? '').trim();
    if (known.has(name)) topics.add(name as WsTopic);
  }
  return topics;
}

export function setClientTopics(client: object, topics: Set<WsTopic>) {
  clientTopics.set(client, topics);
}

export function clientWantsEvent(client: object, type: string): boolean {
  const topic = EVENT_TOPIC[type];
  const topics = clientTopics.get(client);
  if (!topic || !topics) return true;
  return topics.has(topic);
}
