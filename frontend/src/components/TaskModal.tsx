import { useEffect, useState } from "react";
import type { Task, TaskCategory, TaskPayload } from "../types";

interface TaskModalProps {
  task?: Task | null;
  defaultStart: string;
  defaultEnd: string;
  onSave: (payload: TaskPayload, id?: number) => Promise<void>;
  onDelete?: (id: number) => Promise<void>;
  onClose: () => void;
}

const CATEGORIES: {
  id: TaskCategory;
  label: string;
  dot: string;
  activeClass: string;
}[] = [
  {
    id: "work",
    label: "Работа",
    dot: "bg-blue-600",
    activeClass: "bg-blue-50 text-blue-800 border-blue-300",
  },
  {
    id: "study",
    label: "Учёба",
    dot: "bg-sky-600",
    activeClass: "bg-sky-50 text-sky-800 border-sky-300",
  },
  {
    id: "personal",
    label: "Личное",
    dot: "bg-emerald-600",
    activeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
  },
  {
    id: "urgent",
    label: "Важное",
    dot: "bg-red-600",
    activeClass: "bg-red-50 text-red-800 border-red-300",
  },
];

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function TaskModal({
  task,
  defaultStart,
  defaultEnd,
  onSave,
  onDelete,
  onClose,
}: TaskModalProps) {
  const [title, setTitle] = useState(task?.title || "");
  const [description, setDescription] = useState(task?.description || "");
  const [startTime, setStartTime] = useState(
    toLocalInput(task ? task.start_time : defaultStart)
  );
  const [endTime, setEndTime] = useState(
    toLocalInput(task ? task.end_time : defaultEnd)
  );
  const [category, setCategory] = useState<TaskCategory>(task?.category || "work");
  const [remindAt, setRemindAt] = useState(toLocalInput(task?.remind_at || null));
  const [isDone, setIsDone] = useState(task?.is_done || false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const applyReminderOffset = (minutesBefore: number) => {
    if (!startTime) return;
    const startMs = new Date(startTime).getTime();
    const remindDate = new Date(startMs - minutesBefore * 60000);
    setRemindAt(toLocalInput(remindDate.toISOString()));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!title.trim()) {
      setError("Укажите название задачи.");
      return;
    }

    if (new Date(endTime) < new Date(startTime)) {
      setError("Время окончания не может быть раньше начала.");
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          description: description.trim(),
          start_time: new Date(startTime).toISOString(),
          end_time: new Date(endTime).toISOString(),
          category,
          is_done: isDone,
          remind_at: remindAt ? new Date(remindAt).toISOString() : null,
        },
        task?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить задачу");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-lg w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="task-modal-title" className="text-base font-semibold text-slate-900">
            {task ? "Редактировать задачу" : "Новая задача"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs leading-relaxed"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Название
            </label>
            <input
              id="task-title"
              type="text"
              required
              autoFocus
              placeholder="Например: Подготовить отчёт по проекту"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 transition"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Категория
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    aria-pressed={isSelected}
                    className={`h-8 flex items-center justify-center gap-1.5 px-2.5 rounded-lg border text-xs font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      isSelected
                        ? cat.activeClass
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${cat.dot}`} />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="task-start"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Начало
              </label>
              <input
                id="task-start"
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 hover:border-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="task-end"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Окончание
              </label>
              <input
                id="task-end"
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 hover:border-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-1.5">
              <label htmlFor="task-remind" className="text-xs font-medium text-slate-700">
                Напоминание
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => applyReminderOffset(15)}
                  className="px-2 py-0.5 text-xs font-medium bg-white border border-slate-200 rounded text-slate-600 hover:border-slate-300 hover:text-slate-900 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  За 15 мин
                </button>
                <button
                  type="button"
                  onClick={() => applyReminderOffset(60)}
                  className="px-2 py-0.5 text-xs font-medium bg-white border border-slate-200 rounded text-slate-600 hover:border-slate-300 hover:text-slate-900 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                >
                  За 1 час
                </button>
                {remindAt && (
                  <button
                    type="button"
                    onClick={() => setRemindAt("")}
                    className="px-2 py-0.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                  >
                    Сброс
                  </button>
                )}
              </div>
            </div>
            <input
              id="task-remind"
              type="datetime-local"
              value={remindAt}
              onChange={(e) => setRemindAt(e.target.value)}
              className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 hover:border-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Описание
            </label>
            <textarea
              id="task-description"
              rows={2}
              placeholder="Дополнительные детали..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 hover:border-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {task && (
            <label className="flex items-center gap-2.5 py-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isDone}
                onChange={(e) => setIsDone(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
              <span className="text-sm text-slate-700">Задача выполнена</span>
            </label>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-slate-200">
            {task && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await onDelete(task.id);
                    onClose();
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : "Не удалось удалить задачу"
                    );
                  }
                }}
                className="h-9 px-3 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Удалить
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 text-sm bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1"
              >
                {saving ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}