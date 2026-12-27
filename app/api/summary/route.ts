import Anthropic from "@anthropic-ai/sdk";
import { MAX_LENGTH } from "@/lib/schema";
import { summarize } from "@/lib/summarize";

export const maxDuration = 120;

const fail = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!text) return fail(400, "Вставьте текст встречи.");
  if (text.length > MAX_LENGTH) {
    return fail(413, "Текст слишком длинный. Разделите встречу на части и обработайте их по очереди.");
  }

  try {
    return Response.json(await summarize(text));
  } catch (error) {
    // Подробности остаются в логе сервера, пользователю они не помогут.
    console.error("summary failed:", error instanceof Error ? error.message : error);

    if (error instanceof Anthropic.RateLimitError) {
      return fail(429, "Сейчас слишком много запросов. Подождите минуту и повторите.");
    }
    if (error instanceof Anthropic.APIConnectionTimeoutError) {
      return fail(504, "Обработка заняла слишком много времени. Повторите запрос.");
    }
    return fail(502, "Не получилось обработать встречу. Повторите запрос, текст сохранён.");
  }
}
