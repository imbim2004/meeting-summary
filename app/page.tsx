"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { MeetingSummary } from "@/lib/schema";

const EXAMPLE =
  "Договорились выпустить первую версию в пятницу. Аня подготовит макет, Борис проверит форму.";

const OFFLINE = "Нет связи с сервером. Проверьте интернет и повторите, текст сохранён.";

export default function Page() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; canRetry: boolean } | null>(null);
  const [result, setResult] = useState<MeetingSummary | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLElement>(null);

  // На телефоне результат ниже поля: переводим к нему и взгляд, и скринридер.
  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (loading) return;
    if (!text.trim()) {
      setError({ message: "Вставьте текст встречи, чтобы получить итоги.", canRetry: false });
      field.current?.focus();
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await response.json().catch(() => null);
      if (response.ok && data) setResult(data);
      else setError({ message: data?.error ?? "Сервер не ответил. Повторите запрос.", canRetry: true });
    } catch {
      setError({ message: OFFLINE, canRetry: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <h1>Итоги встречи</h1>
        <p>Вставьте расшифровку. Останется главное: о чём договорились и кто что делает.</p>
      </header>

      <form className="row" onSubmit={submit} noValidate>
        <label htmlFor="transcript">Текст встречи</label>
        <div>
          <textarea
            id="transcript"
            ref={field}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (error) setError(null);
            }}
            readOnly={loading}
            aria-invalid={error !== null && !error.canRetry}
            aria-describedby={error ? "error" : undefined}
            placeholder="Вставьте сюда расшифровку разговора"
            rows={9}
          />
          <div className="actions">
            <button type="submit" disabled={loading}>
              {loading ? "Разбираю встречу" : "Подвести итоги"}
            </button>
            {!text && (
              <button type="button" className="link" onClick={() => setText(EXAMPLE)}>
                Вставить пример
              </button>
            )}
          </div>
          {error && (
            <div className="error" id="error" role="alert">
              <p>{error.message}</p>
              {error.canRetry && (
                <button type="button" className="link" onClick={() => submit()}>
                  Повторить
                </button>
              )}
            </div>
          )}
        </div>
      </form>

      {loading && (
        <div className="progress" role="status">
          <span className="sr-only">Разбираю встречу, обычно это занимает несколько секунд</span>
        </div>
      )}

      {result && (
        <section ref={resultRef} tabIndex={-1} aria-label="Итоги">
          <div className="row">
            <h2>Краткое резюме</h2>
            <p className="summary">{result.summary}</p>
          </div>
          <div className="row">
            <h2>Задачи{result.tasks.length > 0 && <span> {result.tasks.length}</span>}</h2>
            {result.tasks.length === 0 ? (
              <p className="summary">На этой встрече задач не обсуждали.</p>
            ) : (
              <ul>
                {result.tasks.map((task, index) => (
                  <li key={index}>
                    <strong>{task.title}</strong>
                    {task.assignee && <span className="who">{task.assignee}</span>}
                    {task.due && <span className="due">{task.due}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
