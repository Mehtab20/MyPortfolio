/* Realtime subscription to published content. Loaded lazily by ContentProvider. */
import { ConvexClient } from 'convex/browser';
import { anyApi } from 'convex/server';

export function subscribe(url, onData) {
  const client = new ConvexClient(url);
  const unsubscribe = client.onUpdate(anyApi.content.published, {}, onData, () => {});
  return () => {
    unsubscribe();
    client.close();
  };
}
