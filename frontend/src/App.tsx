import { useCallback, useEffect, useMemo, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin, { type EventResizeDoneArg } from "@fullcalendar/interaction";
import type {
  DateSelectArg,
  EventClickArg,
  EventContentArg,
  EventDropArg,
} from "@fullcalendar/core";
import ruLocale from "@fullcalendar/core/locales/ru";
import { api, clearTokens, getAccessToken } from "./api";
import type { Task, TaskCategory, TaskPayload } from "./types";
import { AuthForm } from "./components/AuthForm";
import { TaskModal } from "./components/TaskModal";

const CATEGORY_META: Record<
  TaskCategory,
  { label: string; bg: string; border: string; text: string; dot: string }
> = {
  work: {
    label: "Работа",
    bg: "#eff6ff",
    border: "#2563eb",
    text: "#1e3a8a",
    dot: "bg-blue-600",
  },
  study: {
    label: "Учёба",
    bg: "#f0f9ff",
    border: "#0284c7",
    text: "#0c4a6e",
    dot: "bg-sky-600",
  },
  personal: {
    label: "Личное",
    bg: "#ecfdf5",
    border: "#059669",
    text: "#064e3b",
    dot: "bg-emerald-600",
  },
  urgent: {
    label: "Важное",
    bg: "#fef2f2",
    border: "#dc2626",
    text: "#7f1d1d",
    dot: "bg-red-600",
  },
};

function formatTimeRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  return `${fmt(startIso)} – ${fmt(endIso)}`;
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(getAccessToken()));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState<TaskCategory | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [slotRange, setSlotRange] = useState({ start: "", end: "" });

  const loadTasks = useCallback(async () => {
    setError("");
    try {
      const data = await api.getTasks();
      setTasks(data);
    } catch (err) {
      if (!getAccessToken()) {
        setIsAuthenticated(false);
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Не удалось загрузить задачи. Проверьте подключение к серверу."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      setIsLoading(true);
      loadTasks();
    }
  }, [isAuthenticated, loadTasks]);

  const filteredTasks = useMemo(() => {
    if (activeFilter === "all") return tasks;
    return tasks.filter((t) => t.category === activeFilter);
  }, [tasks, activeFilter]);

  const todayTasks = useMemo(() => {
    const todayStr = new Date().toDateString();
    return filteredTasks
      .filter((t) => new Date(t.start_time).toDateString() === todayStr)
      .sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
      );
  }, [filteredTasks]);

  const completedCount = tasks.filter((t) => t.is_done).length;
  const progressPercent = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  if (!isAuthenticated) {
    return <AuthForm onSuccess={() => setIsAuthenticated(true)} />;
  }

  const openCreateModal = (startIso?: string, endIso?: string) => {
    let start = startIso;
    let end = endIso;

    if (!start || !end) {
      const now = new Date();
      now.setMinutes(0, 0, 0);
      const nextHour = new Date(now.getTime() + 3600000);
      const afterHour = new Date(nextHour.getTime() + 3600000);
      start = nextHour.toISOString();
      end = afterHour.toISOString();
    }

    setSelectedTask(null);
    setSlotRange({ start, end });
    setModalOpen(true);
  };

  const handleDateSelect = (selectInfo: DateSelectArg) => {
    if (selectInfo.allDay) {
      const start = new Date(selectInfo.start);
      start.setHours(9, 0, 0, 0);
      const end = new Date(start.getTime() + 3600000);
      openCreateModal(start.toISOString(), end.toISOString());
      return;
    }

    openCreateModal(
      selectInfo.start.toISOString(),
      selectInfo.end.toISOString()
    );
  };

  const handleEventClick = (clickInfo: EventClickArg) => {
    const found = tasks.find((t) => t.id === Number(clickInfo.event.id));
    if (found) {
      setSelectedTask(found);
      setSlotRange({ start: found.start_time, end: found.end_time });
      setModalOpen(true);
    }
  };

  const handleEventMove = async (info: EventDropArg | EventResizeDoneArg) => {
    const id = Number(info.event.id);
    if (!info.event.start) return;
    const end =
      info.event.end || new Date(info.event.start.getTime() + 3600000);

    try {
      setError("");
      await api.updateTask(id, {
        start_time: info.event.start.toISOString(),
        end_time: end.toISOString(),
      });
      await loadTasks();
    } catch {
      info.revert();
      setError("Не удалось обновить время задачи.");
    }
  };

  const handleToggleDone = async (task: Task) => {
    try {
      setError("");
      await api.updateTask(task.id, { is_done: !task.is_done });
      await loadTasks();
    } catch {
      setError("Не удалось обновить статус задачи.");
    }
  };

  const handleSaveTask = async (payload: TaskPayload, id?: number) => {
    if (id) {
      await api.updateTask(id, payload);
    } else {
      await api.createTask(payload);
    }
    await loadTasks();
  };

  const handleDeleteTask = async (id: number) => {
    await api.deleteTask(id);
    await loadTasks();
  };

  const calendarEvents = filteredTasks.map((task) => {
    const meta = CATEGORY_META[task.category];
    return {
      id: String(task.id),
      title: task.title,
      start: task.start_time,
      end: task.end_time,
      backgroundColor: task.is_done ? "#f1f5f9" : meta.bg,
      borderColor: task.is_done ? "#cbd5e1" : meta.border,
      textColor: task.is_done ? "#64748b" : meta.text,
      extendedProps: {
        isDone: task.is_done,
        accent: task.is_done ? "#94a3b8" : meta.border,
        hasReminder: Boolean(task.remind_at && !task.reminder_sent),
      },
    };
  });

  const renderEventContent = (eventInfo: EventContentArg) => {
    const { isDone, accent, hasReminder } = eventInfo.event.extendedProps;
    return (
      <div
        className="flex items-start gap-1.5 w-full overflow-hidden pl-1.5 border-l-[3px]"
        style={{ borderLeftColor: accent }}
      >
        <div className="min-w-0 flex-1">
          {eventInfo.timeText && (
            <div className="text-[11px] font-medium opacity-80 leading-tight truncate tabular-nums">
              {eventInfo.timeText}
            </div>
          )}
          <div
            className={`text-xs font-medium leading-snug truncate ${
              isDone ? "line-through opacity-75" : ""
            }`}
          >
            {eventInfo.event.title}
          </div>
        </div>
        {hasReminder && !isDone && (
          <span
            title="Установлено напоминание"
            className="shrink-0 mt-1 w-1.5 h-1.5 rounded-full bg-current opacity-75"
          />
        )}
      </div>
    );
  };

  const todayFormatted = new Date().toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const todayShort = new Date().toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });

  return (
    <div className="min-h-dvh bg-slate-50 flex flex-col">
      {/* Компактная верхняя панель */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </div>
            <span className="text-sm font-semibold text-slate-900 truncate">
              TaskFlow
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 capitalize truncate">
              {todayFormatted}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="h-8 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium rounded-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 inline-flex items-center gap-1.5"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Новая задача</span>
            </button>

            <button
              type="button"
              onClick={() => {
                clearTokens();
                setIsAuthenticated(false);
              }}
              className="h-8 px-2.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              Выйти
            </button>
          </div>
        </div>
      </header>

      {/* Основная область */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-3 sm:p-5 flex flex-col gap-3">
        {/* Баннер ошибки API */}
        {error && (
          <div
            role="alert"
            className="px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-3 text-xs text-red-700"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadTasks()}
              className="shrink-0 font-medium underline hover:text-red-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
            >
              Повторить
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-4 items-start">
          {/* Боковая панель */}
          <aside className="w-full lg:w-72 xl:w-76 shrink-0 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {/* Блок прогресса */}
            <div className="p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-slate-600">Выполнение задач</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {completedCount} из {tasks.length} ({progressPercent}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Фильтр по категориям */}
            <div className="p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Категории
                </h2>
                {activeFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter("all")}
                    className="text-xs text-blue-600 hover:text-blue-700 font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                  >
                    Сбросить
                  </button>
                )}
              </div>

              <div className="flex flex-wrap lg:flex-col gap-1">
                <button
                  type="button"
                  onClick={() => setActiveFilter("all")}
                  aria-pressed={activeFilter === "all"}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                    activeFilter === "all"
                      ? "bg-blue-50 text-blue-700 font-semibold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <span>Все задачи</span>
                  <span className="tabular-nums text-slate-500">{tasks.length}</span>
                </button>

                {(Object.keys(CATEGORY_META) as TaskCategory[]).map((catKey) => {
                  const meta = CATEGORY_META[catKey];
                  const count = tasks.filter((t) => t.category === catKey).length;
                  const isActive = activeFilter === catKey;

                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => setActiveFilter(catKey)}
                      aria-pressed={isActive}
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                        isActive
                          ? "bg-slate-100 text-slate-900 font-semibold"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                        <span>{meta.label}</span>
                      </span>
                      <span className="tabular-nums text-slate-500">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Задачи на сегодня */}
            <div className="p-4">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Сегодня, {todayShort}
                </h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {todayTasks.length}
                </span>
              </div>

              {isLoading ? (
                <div className="space-y-2 py-1" aria-busy="true">
                  <div className="h-9 bg-slate-100 rounded-lg" />
                  <div className="h-9 bg-slate-100 rounded-lg" />
                </div>
              ) : todayTasks.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  {activeFilter === "all"
                    ? "На сегодня задач нет."
                    : "В выбранной категории задач на сегодня нет."}
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {todayTasks.map((task) => {
                    const meta = CATEGORY_META[task.category];
                    return (
                      <li
                        key={task.id}
                        className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition"
                      >
                        <input
                          type="checkbox"
                          checked={task.is_done}
                          onChange={() => handleToggleDone(task)}
                          aria-label={`Отметить задачу «${task.title}»`}
                          className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTask(task);
                            setSlotRange({
                              start: task.start_time,
                              end: task.end_time,
                            });
                            setModalOpen(true);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                        >
                          <div
                            className={`text-xs font-medium truncate ${
                              task.is_done
                                ? "line-through text-slate-400"
                                : "text-slate-800"
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            <span className="text-[11px] text-slate-500 tabular-nums">
                              {formatTimeRange(task.start_time, task.end_time)}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* Рабочая область календаря */}
          <section className="flex-1 min-w-0 w-full bg-white border border-slate-200 rounded-xl p-3 sm:p-4">
            {isLoading && (
              <div
                className="mb-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-center gap-2"
                role="status"
              >
                <svg
                  className="w-3.5 h-3.5 animate-spin text-blue-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                  />
                </svg>
                <span>Загрузка расписания...</span>
              </div>
            )}

            {!isLoading && !error && tasks.length === 0 && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Задач пока нет. Выделите интервал времени в сетке или создайте задачу вручную.
                </span>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="shrink-0 font-medium text-blue-600 hover:text-blue-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  Создать
                </button>
              </div>
            )}

            {!isLoading && tasks.length > 0 && filteredTasks.length === 0 && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>В выбранной категории задач нет.</span>
                <button
                  type="button"
                  onClick={() => setActiveFilter("all")}
                  className="shrink-0 font-medium text-blue-600 hover:text-blue-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
                >
                  Показать все
                </button>
              </div>
            )}

            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="timeGridWeek"
              locale={ruLocale}
              buttonText={{
                today: "Сегодня",
                day: "День",
                week: "Неделя",
                month: "Месяц",
              }}
              firstDay={1}
              allDaySlot={false}
              nowIndicator={true}
              stickyHeaderDates={true}
              scrollTime="08:00:00"
              slotLabelFormat={{
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }}
              eventTimeFormat={{
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
              }}
              dayMaxEvents={3}
              headerToolbar={{
                left: "prev,next today",
                center: "title",
                right: "timeGridDay,timeGridWeek,dayGridMonth",
              }}
              selectable={true}
              editable={true}
              events={calendarEvents}
              eventContent={renderEventContent}
              select={handleDateSelect}
              eventClick={handleEventClick}
              eventDrop={handleEventMove}
              eventResize={handleEventMove}
              height="auto"
            />
          </section>
        </div>
      </main>

      {modalOpen && (
        <TaskModal
          task={selectedTask}
          defaultStart={slotRange.start}
          defaultEnd={slotRange.end}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}