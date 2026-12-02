import { createClient } from "redis";

const client = createClient({
  url: process.env.REDIS_URL ?? "redis://127.0.0.1:6379",
});

client.on("error", (err) => console.error("Redis Error:", err));

await client.connect();

export async function getObjectFromRedis<T>(key: string): Promise<T | null> {
  const value = await client.get(key);
  return value ? (JSON.parse(value) as T) : null;
}

export async function setObjectToRedis(
  key: string,
  obj: unknown
): Promise<void> {
  await client.set(key, JSON.stringify(obj));
}

export async function flushRedisDb(): Promise<void> {
  await client.flushDb();
  console.log("Redis DB flushed");
}
