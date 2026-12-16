import { useCallback, useEffect, useMemo, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin, { type EventResizeDoneArg } from "@fullcalendar/interaction";
import type { DateSelectArg, EventClickArg, EventContentArg, EventDropArg } from "@fullcalendar/core";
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
    bg: "#eef2ff",
    border: "#4f46e5",
    text: "#3730a3",
    dot: "bg-indigo-500",
  },
  study: {
    label: "Учёба",
    bg: "#f5f3ff",
    border: "#7c3aed",
    text: "#5b21b6",
    dot: "bg-violet-500",
  },
  personal: {
    label: "Личное",
    bg: "#ecfdf5",
    border: "#059669",
    text: "#065f46",
    dot: "bg-emerald-500",
  },
  urgent: {
    label: "Важное",
    bg: "#fff1f2",
    border: "#e11d48",
    text: "#9f1239",
    dot: "bg-rose-500",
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
  const [activeFilter, setActiveFilter] = useState<TaskCategory | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [slotRange, setSlotRange] = useState({ start: "", end: "" });

  const loadTasks = useCallback(async () => {
    try {
      const data = await api.getTasks();
      setTasks(data);
    } catch {
      clearTokens();
      setIsAuthenticated(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      loadTasks();
    }
  }, [isAuthenticated, loadTasks]);

  const filteredTasks = useMemo(() => {
    if (activeFilter === "all") return tasks;
    return tasks.filter((t) => t.category === activeFilter);
  }, [tasks, activeFilter]);

  const todayTasks = useMemo(() => {
    const todayStr = new Date().toDateString();
    return tasks.filter((t) => new Date(t.start_time).toDateString() === todayStr);
  }, [tasks]);

  const completedCount = tasks.filter((t) => t.is_done).length;
  const progressPercent = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;

  if (!isAuthenticated) {
    return <AuthForm onSuccess={() => setIsAuthenticated(true)} />;
  }

  const handleDateSelect = (selectInfo: DateSelectArg) => {
    setSelectedTask(null);
    setSlotRange({
      start: selectInfo.start.toISOString(),
      end: selectInfo.end.toISOString(),
    });
    setModalOpen(true);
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
    const end = info.event.end || new Date(info.event.start.getTime() + 3600000);

    await api.updateTask(id, {
      start_time: info.event.start.toISOString(),
      end_time: end.toISOString(),
    });
    await loadTasks();
  };

  const handleToggleDone = async (task: Task) => {
    await api.updateTask(task.id, { is_done: !task.is_done });
    await loadTasks();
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
        className="flex items-start gap-1.5 w-full overflow-hidden py-0.5 pl-1.5 border-l-[3px]"
        style={{ borderLeftColor: accent }}
      >
        <div className="min-w-0 flex-1">
          {eventInfo.timeText && (
            <div className="text-[10px] font-semibold opacity-75 leading-tight truncate">
              {eventInfo.timeText}
            </div>
          )}
          <div
            className={`text-xs font-semibold leading-snug truncate ${
              isDone ? "line-through opacity-70" : ""
            }`}
          >
            {eventInfo.event.title}
          </div>
        </div>
        {hasReminder && !isDone && (
          <span className="shrink-0 mt-0.5 w-1.5 h-1.5 rounded-full bg-current opacity-70" />
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Верхняя навигационная панель */}
      <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shadow-indigo-600/25">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-none">
                TaskFlow
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {new Date().toLocaleDateString("ru-RU", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                const now = new Date();
                now.setMinutes(0, 0, 0);
                const start = new Date(now.getTime() + 3600000);
                const end = new Date(start.getTime() + 3600000);
                setSelectedTask(null);
                setSlotRange({ start: start.toISOString(), end: end.toISOString() });
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white text-sm font-semibold rounded-xl shadow-sm shadow-indigo-600/20 transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Новая задача</span>
            </button>

            <button
              onClick={() => {
                clearTokens();
                setIsAuthenticated(false);
              }}
              title="Выйти из аккаунта"
              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Основная рабочая область */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Левая панель: прогресс, фильтры и задачи на сегодня */}
        <aside className="lg:col-span-3 space-y-5">
          {/* Карточка прогресса */}
          <div className="bg-white rounded-2xl p-5 shadow-xs ring-1 ring-slate-900/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Общий прогресс
              </span>
              <span className="text-sm font-bold text-indigo-600">{progressPercent}%</span>
            </div>
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-600 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-2.5">
              Выполнено <strong className="text-slate-700">{completedCount}</strong> из{" "}
              <strong className="text-slate-700">{tasks.length}</strong> задач
            </p>
          </div>

          {/* Фильтры по категориям */}
          <div className="bg-white rounded-2xl p-5 shadow-xs ring-1 ring-slate-900/5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Категории
            </h2>
            <div className="space-y-1">
              <button
                onClick={() => setActiveFilter("all")}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                  activeFilter === "all"
                    ? "bg-indigo-50 text-indigo-700 font-semibold"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>Все задачи</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white text-slate-600 shadow-2xs">
                  {tasks.length}
                </span>
              </button>

              {(Object.keys(CATEGORY_META) as TaskCategory[]).map((catKey) => {
                const meta = CATEGORY_META[catKey];
                const count = tasks.filter((t) => t.category === catKey).length;
                return (
                  <button
                    key={catKey}
                    onClick={() => setActiveFilter(catKey)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${
                      activeFilter === catKey
                        ? "bg-slate-100 text-slate-900 font-semibold"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className={`w-2.5 h-2.5 rounded-full ${meta.dot}`} />
                      {meta.label}
                    </span>
                    <span className="text-xs text-slate-400">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Быстрый список на сегодня */}
          <div className="bg-white rounded-2xl p-5 shadow-xs ring-1 ring-slate-900/5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                План на сегодня
              </h2>
              <span className="text-xs font-medium text-slate-400">
                {todayTasks.length}
              </span>
            </div>

            {todayTasks.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                На сегодня задач нет. Выделите время в календаре, чтобы добавить.
              </p>
            ) : (
              <div className="space-y-2">
                {todayTasks.map((task) => {
                  const meta = CATEGORY_META[task.category];
                  return (
                    <div
                      key={task.id}
                      className="group flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/70 transition"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleDone(task)}
                        className={`mt-0.5 w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition cursor-pointer ${
                          task.is_done
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-slate-300 hover:border-indigo-500 bg-white"
                        }`}
                      >
                        {task.is_done && (
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>

                      <div
                        onClick={() => {
                          setSelectedTask(task);
                          setSlotRange({ start: task.start_time, end: task.end_time });
                          setModalOpen(true);
                        }}
                        className="min-w-0 flex-1 cursor-pointer"
                      >
                        <p
                          className={`text-xs font-semibold truncate ${
                            task.is_done ? "line-through text-slate-400" : "text-slate-800"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          <span className="text-[11px] text-slate-400">
                            {formatTimeRange(task.start_time, task.end_time)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Правая область: интерактивный календарь */}
        <section className="lg:col-span-9 bg-white rounded-3xl shadow-xs ring-1 ring-slate-900/5 p-5 sm:p-6">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView="timeGridWeek"
            locale={ruLocale}
            firstDay={1}
            allDaySlot={false}
            nowIndicator={true}
            scrollTime="08:00:00"
            headerToolbar={{
              left: "prev,next today",
              center: "title",
              right: "dayGridMonth,timeGridWeek,timeGridDay",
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