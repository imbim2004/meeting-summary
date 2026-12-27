import { z } from "zod";

// Одна схема на всё приложение: её получает модель, по ней типизирован клиент.
// null в assignee и due значит «на встрече не назвали».
export const summarySchema = z.object({
  summary: z.string().describe("Краткое резюме встречи, 1-4 предложения"),
  tasks: z.array(
    z.object({
      title: z.string().describe("Что сделать, начиная с глагола в инфинитиве"),
      assignee: z.string().nullable().describe("Кто отвечает, если это назвали на встрече, иначе null"),
      due: z.string().nullable().describe("Срок именно этой задачи словами участников, иначе null"),
    }),
  ),
});

export type MeetingSummary = z.infer<typeof summarySchema>;

export const MAX_LENGTH = 200_000;
