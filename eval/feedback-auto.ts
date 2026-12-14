import { Redis } from "@upstash/redis";
import { processFeedback, type Classification } from "@/lib/feedback-automation";

async function main() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error("feedback storage credentials required");
  const redis = new Redis({ url, token });
  // 원본 목록을 삭제하지 않고 페이지별로 읽는다. 커서는 사용하지 않아 수정/동률 항목도 재확인한다.
  let scanned = 0;
  const total = { saved: 0, duplicate: 0, weak: 0, unlabelled: 0, quarantined: 0, expired: 0 };
  for (let offset = 0; ; offset += 200) {
    const ids = await redis.zrange<string[]>("fb:index", offset, offset + 199);
    const counts = await processFeedback(ids, { read: id => redis.get(`fb:rec:${id}`), get: key => redis.get<Classification>(key), save: async (key, value) => { await redis.set(key, value, { ex: 180 * 86400 }); } });
    for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += counts[k];
    scanned += ids.length;
    if (ids.length < 200) break;
    if (scanned >= 10000) throw new Error("feedback scan bound reached; increase capacity before continuing");
  }
  console.log(JSON.stringify({ event: "feedback_classified", scanned, ...total }));
}
main().catch(() => { console.error("feedback automation failed; retry will retain unprocessed items"); process.exitCode = 1; });
