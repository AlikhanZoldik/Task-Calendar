import { useEffect, useState } from "react";
import type { Task, TaskCategory, TaskPayload, TaskRecurrence } from "../types";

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
  color: string;
  softBg: string;
  textColor: string;
}[] = [
  {
    id: "work",
    label: "Работа",
    color: "#2563EB",
    softBg: "#EFF6FF",
    textColor: "#1E3A8A",
  },
  {
    id: "study",
    label: "Учёба",
    color: "#7C3AED",
    softBg: "#F5F3FF",
    textColor: "#4C1D95",
  },
  {
    id: "personal",
    label: "Личное",
    color: "#059669",
    softBg: "#ECFDF5",
    textColor: "#064E3B",
  },
  {
    id: "urgent",
    label: "Важное",
    color: "#E11D48",
    softBg: "#FFF1F2",
    textColor: "#881337",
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
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(task?.recurrence || "none");
  const [recurrenceWeekday, setRecurrenceWeekday] = useState(() =>
    task?.recurrence_weekday ?? (new Date(task?.start_time || defaultStart).getDay() + 6) % 7
  );
  const [weekdayManuallySelected, setWeekdayManuallySelected] = useState(
    task?.recurrence === "weekly"
  );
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
          recurrence,
          recurrence_weekday: recurrence === "weekly" ? recurrenceWeekday : null,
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
      className="fixed inset-0 z-50 bg-[#172033]/40 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="bg-[var(--surface)] border border-[var(--border)] rounded-[12px] shadow-sm w-full max-w-[460px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2
            id="task-modal-title"
            className="text-[18px] font-[650] text-[var(--text-primary)]"
          >
            {task ? "Редактировать задачу" : "Новая задача"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA] text-[var(--danger)] text-[12px] leading-relaxed"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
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
              className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50 transition"
            />
          </div>

          <div>
            <span className="block text-[14px] font-medium text-[var(--text-primary)] mb-2">
              Категория
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => {
                const isSelected = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    aria-pressed={isSelected}
                    style={
                      isSelected
                        ? {
                            backgroundColor: cat.softBg,
                            borderColor: cat.color,
                            color: cat.textColor,
                          }
                        : undefined
                    }
                    className={`h-[40px] flex items-center justify-center gap-2 px-3 rounded-[8px] border text-[14px] font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                      isSelected
                        ? ""
                        : "bg-[var(--surface)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="task-recurrence" className="block text-[14px] font-medium text-[var(--text-primary)] mb-2">
                Повторять
              </label>
              <select
                id="task-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]/50"
              >
                <option value="none">Не повторять</option>
                <option value="daily">Каждый день</option>
                <option value="weekly">Каждую неделю</option>
                <option value="monthly">Каждый месяц</option>
                <option value="yearly">Каждый год</option>
              </select>
            </div>
            {recurrence === "weekly" && (
              <div>
                <label htmlFor="task-weekday" className="block text-[14px] font-medium text-[var(--text-primary)] mb-2">
                  День недели
                </label>
                <select
                  id="task-weekday"
                  value={recurrenceWeekday}
                  onChange={(e) => {
                    setRecurrenceWeekday(Number(e.target.value));
                    setWeekdayManuallySelected(true);
                  }}
                  className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]/50"
                >
                  <option value={0}>Понедельник</option>
                  <option value={1}>Вторник</option>
                  <option value={2}>Среда</option>
                  <option value={3}>Четверг</option>
                  <option value={4}>Пятница</option>
                  <option value={5}>Суббота</option>
                  <option value={6}>Воскресенье</option>
                </select>
              </div>
            )}
            {recurrence !== "none" && (
              <p className="sm:col-span-2 text-[12px] text-[var(--text-secondary)]">
                Повтор применяется ко всей серии; дата окончания не задана.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="task-start"
                className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
              >
                Начало
              </label>
              <input
                id="task-start"
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  if (!weekdayManuallySelected) {
                    setRecurrenceWeekday((new Date(e.target.value).getDay() + 6) % 7);
                  }
                }}
                className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50"
              />
            </div>

            <div>
              <label
                htmlFor="task-end"
                className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
              >
                Окончание
              </label>
              <input
                id="task-end"
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50"
              />
            </div>
          </div>

          <div className="p-3 rounded-[8px] bg-[var(--surface-muted)] border border-[var(--border)] space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label
                htmlFor="task-remind"
                className="text-[14px] font-medium text-[var(--text-primary)]"
              >
                Напоминание
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyReminderOffset(15)}
                  className="h-7 px-2 text-[12px] font-medium bg-[var(--surface)] border border-[var(--border)] rounded-[6px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  За 15 мин
                </button>
                <button
                  type="button"
                  onClick={() => applyReminderOffset(60)}
                  className="h-7 px-2 text-[12px] font-medium bg-[var(--surface)] border border-[var(--border)] rounded-[6px] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  За 1 час
                </button>
                {remindAt && (
                  <button
                    type="button"
                    onClick={() => setRemindAt("")}
                    className="h-7 px-2 text-[12px] font-medium text-[var(--danger)] hover:bg-[#FEF2F2] rounded-[6px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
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
              className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50"
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
            >
              Описание
            </label>
            <textarea
              id="task-description"
              rows={2}
              placeholder="Дополнительные детали..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50"
            />
          </div>

          {task && (
            <label className="flex items-center gap-2.5 py-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isDone}
                onChange={(e) => setIsDone(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              />
              <span className="text-[14px] text-[var(--text-primary)]">
                {recurrence === "none" ? "Задача выполнена" : "Завершить всю серию"}
              </span>
            </label>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[var(--border)]">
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
                className="h-[40px] px-3 text-[14px] font-medium text-[var(--danger)] hover:bg-[#FEF2F2] rounded-[8px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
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
                className="h-[40px] px-4 text-[14px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-muted)] border border-[var(--border)] rounded-[8px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-[40px] px-4 text-[14px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-medium rounded-[8px] transition disabled:opacity-60 cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--focus-ring)]"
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
