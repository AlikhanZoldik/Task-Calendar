import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin, { type EventResizeDoneArg } from "@fullcalendar/interaction";
import type {
  DateSelectArg,
  DatesSetArg,
  EventClickArg,
  EventContentArg,
  EventDropArg,
} from "@fullcalendar/core";
import ruLocale from "@fullcalendar/core/locales/ru";
import { api, clearTokens, getAccessToken } from "./api";
import type { Task, TaskCategory, TaskPayload } from "./types";
import { AuthForm } from "./components/AuthForm";
import { TaskModal } from "./components/TaskModal";

type CalendarViewMode = "timeGridDay" | "timeGridWeek" | "dayGridMonth";

const CATEGORY_META: Record<
  TaskCategory,
  { label: string; color: string; bg: string; text: string }
> = {
  work: {
    label: "Работа",
    color: "#2563EB",
    bg: "var(--event-work-bg)",
    text: "var(--event-work-text)",
  },
  study: {
    label: "Учёба",
    color: "#7C3AED",
    bg: "var(--event-study-bg)",
    text: "var(--event-study-text)",
  },
  personal: {
    label: "Личное",
    color: "#059669",
    bg: "var(--event-personal-bg)",
    text: "var(--event-personal-text)",
  },
  urgent: {
    label: "Важное",
    color: "#E11D48",
    bg: "var(--event-urgent-bg)",
    text: "var(--event-urgent-text)",
  },
};

const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const MONTHS_NOMINATIVE = [
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

function formatPeriodHeading(info: DatesSetArg): string {
  const viewType = info.view.type as CalendarViewMode;

  if (viewType === "dayGridMonth") {
    const current = info.view.currentStart;
    return `${MONTHS_NOMINATIVE[current.getMonth()]} ${current.getFullYear()}`;
  }

  if (viewType === "timeGridDay") {
    const d = info.start;
    return `${d.getDate()} ${MONTHS_GENITIVE[d.getMonth()]} ${d.getFullYear()}`;
  }

  // Недельный режим: формат «14–20 декабря 2026»
  const start = info.start;
  const end = new Date(info.end.getTime() - 86400000);

  const startDay = start.getDate();
  const endDay = end.getDate();
  const startMonth = start.getMonth();
  const endMonth = end.getMonth();
  const startYear = start.getFullYear();
  const endYear = end.getFullYear();

  if (startYear === endYear && startMonth === endMonth) {
    return `${startDay}–${endDay} ${MONTHS_GENITIVE[endMonth]} ${endYear}`;
  }

  if (startYear === endYear) {
    return `${startDay} ${MONTHS_GENITIVE[startMonth]} – ${endDay} ${MONTHS_GENITIVE[endMonth]} ${endYear}`;
  }

  return `${startDay} ${MONTHS_GENITIVE[startMonth]} ${startYear} – ${endDay} ${MONTHS_GENITIVE[endMonth]} ${endYear}`;
}

function formatTimeRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  return `${fmt(startIso)}–${fmt(endIso)}`;
}

type TaskOccurrence = { id: string; taskId: number; start: Date; end: Date };

function taskOccurrences(task: Task, rangeStart: Date, rangeEnd: Date): TaskOccurrence[] {
  const anchor = new Date(task.start_time);
  const duration = new Date(task.end_time).getTime() - anchor.getTime();
  if (duration <= 0 || anchor >= rangeEnd) return [];
  if (!task.recurrence || task.recurrence === "none") {
    const end = new Date(anchor.getTime() + duration);
    return end > rangeStart
      ? [{ id: String(task.id), taskId: task.id, start: anchor, end }]
      : [];
  }

  let occurrence = new Date(anchor);
  const dayNumber = (date: Date) =>
    Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const monthNumber = (date: Date) => date.getFullYear() * 12 + date.getMonth();
  const monthlyDate = (offset: number) => {
    const result = new Date(anchor);
    result.setDate(1);
    result.setMonth(anchor.getMonth() + offset);
    const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
    result.setDate(Math.min(anchor.getDate(), lastDay));
    return result;
  };
  const yearlyDate = (offset: number) => {
    const year = anchor.getFullYear() + offset;
    const lastDay = new Date(year, anchor.getMonth() + 1, 0).getDate();
    return new Date(
      year,
      anchor.getMonth(),
      Math.min(anchor.getDate(), lastDay),
      anchor.getHours(),
      anchor.getMinutes(),
      anchor.getSeconds(),
      anchor.getMilliseconds(),
    );
  };

  if (task.recurrence === "daily") {
    const days = Math.max(0, dayNumber(rangeStart) - dayNumber(anchor));
    occurrence.setDate(occurrence.getDate() + days);
    while (occurrence < rangeStart) occurrence.setDate(occurrence.getDate() + 1);
  } else if (task.recurrence === "weekly") {
    const weekday = task.recurrence_weekday ?? (anchor.getDay() + 6) % 7;
    const targetDay = (weekday + 1) % 7;
    occurrence.setDate(occurrence.getDate() + ((targetDay - occurrence.getDay() + 7) % 7));
    const weeks = Math.max(0, Math.floor((dayNumber(rangeStart) - dayNumber(occurrence)) / 7));
    occurrence.setDate(occurrence.getDate() + weeks * 7);
    while (occurrence < rangeStart) occurrence.setDate(occurrence.getDate() + 7);
  } else if (task.recurrence === "monthly") {
    let offset = Math.max(0, monthNumber(rangeStart) - monthNumber(anchor));
    occurrence = monthlyDate(offset);
    while (occurrence < rangeStart) occurrence = monthlyDate(++offset);
  } else if (task.recurrence === "yearly") {
    let offset = Math.max(0, rangeStart.getFullYear() - anchor.getFullYear());
    occurrence = yearlyDate(offset);
    while (occurrence < rangeStart) occurrence = yearlyDate(++offset);
  }

  const occurrences: TaskOccurrence[] = [];
  for (let count = 0; occurrence < rangeEnd && count < 90; count += 1) {
    occurrences.push({
      id: `${task.id}@${occurrence.getTime()}`,
      taskId: task.id,
      start: new Date(occurrence),
      end: new Date(occurrence.getTime() + duration),
    });
    const next = new Date(occurrence);
    if (task.recurrence === "daily") next.setDate(next.getDate() + 1);
    else if (task.recurrence === "weekly") next.setDate(next.getDate() + 7);
    else if (task.recurrence === "monthly") {
      const offset = monthNumber(occurrence) - monthNumber(anchor) + 1;
      occurrence = monthlyDate(offset);
      continue;
    } else if (task.recurrence === "yearly") {
      const offset = occurrence.getFullYear() - anchor.getFullYear() + 1;
      occurrence = yearlyDate(offset);
      continue;
    }
    occurrence = next;
  }
  return occurrences;
}

function isOccurrenceDone(task: Task, start: Date): boolean {
  return task.is_done || (task.completed_occurrences ?? []).includes(start.toISOString());
}

export default function App() {
  const calendarRef = useRef<FullCalendar | null>(null);
  const miniCalendarRef = useRef<FullCalendar | null>(null);

  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(getAccessToken()));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState<TaskCategory | "all">("all");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem("taskflow-theme");
    if (saved === "light" || saved === "dark") return saved;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [miniMonthTitle, setMiniMonthTitle] = useState("");

  const [currentView, setCurrentView] = useState<CalendarViewMode>(() =>
    typeof window !== "undefined" && window.innerWidth < 768
      ? "timeGridDay"
      : "timeGridWeek"
  );
  const [periodTitle, setPeriodTitle] = useState("");
  const [visibleRange, setVisibleRange] = useState(() => {
    const now = new Date();
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1),
      end: new Date(now.getFullYear(), now.getMonth() + 2, 1),
    };
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [slotRange, setSlotRange] = useState({ start: "", end: "" });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("taskflow-theme", theme);
  }, [theme]);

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
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return filteredTasks.flatMap((task) =>
      taskOccurrences(task, start, end).map((occurrence) => ({
        ...task,
        start_time: occurrence.start.toISOString(),
        end_time: occurrence.end.toISOString(),
      }))
    )
      .sort(
        (a, b) =>
          new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
      );
  }, [filteredTasks]);

  const visibleTaskOccurrences = tasks.flatMap((task) =>
    taskOccurrences(task, visibleRange.start, visibleRange.end).map((occurrence) => ({ task, occurrence }))
  );
  const completedCount = visibleTaskOccurrences.filter(({ task, occurrence }) =>
    task.is_done || (task.completed_occurrences ?? []).includes(occurrence.start.toISOString())
  ).length;
  const progressPercent = visibleTaskOccurrences.length
    ? Math.round((completedCount / visibleTaskOccurrences.length) * 100)
    : 0;

  if (!isAuthenticated) {
    return <AuthForm onSuccess={() => setIsAuthenticated(true)} />;
  }

  const handleDatesSet = (info: DatesSetArg) => {
    setCurrentView(info.view.type as CalendarViewMode);
    setPeriodTitle(formatPeriodHeading(info));
    setVisibleRange({ start: info.start, end: info.end });
    const focus = info.view.type === "dayGridMonth" ? info.view.currentStart : info.start;
    miniCalendarRef.current?.getApi().gotoDate(focus);
  };

  const handleMiniDatesSet = (info: DatesSetArg) => {
    setMiniMonthTitle(new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(info.view.currentStart));
  };

  const handleMiniDateClick = (dateStr: string) => {
    const date = new Date(`${dateStr}T12:00:00`);
    setSelectedDate(date);
    calendarRef.current?.getApi().gotoDate(date);
    setMobileSidebarOpen(false);
  };

  const toggleTheme = () => setTheme((current) => current === "light" ? "dark" : "light");

  const handleNavigate = (action: "prev" | "next" | "today") => {
    const apiInstance = calendarRef.current?.getApi();
    if (!apiInstance) return;
    if (action === "prev") apiInstance.prev();
    if (action === "next") apiInstance.next();
    if (action === "today") {
      const today = new Date();
      setSelectedDate(today);
      apiInstance.today();
    }
  };

  const handleViewChange = (view: CalendarViewMode) => {
    const apiInstance = calendarRef.current?.getApi();
    if (!apiInstance) return;
    apiInstance.changeView(view);
    setCurrentView(view);
  };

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
    setSelectedDate(selectInfo.start);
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
    const taskId = Number(clickInfo.event.extendedProps.taskId ?? clickInfo.event.id);
    const found = tasks.find((t) => t.id === taskId);
    if (found) {
      setSelectedDate(new Date(found.start_time));
      setSelectedTask(found);
      setSlotRange({ start: found.start_time, end: found.end_time });
      setModalOpen(true);
    }
  };

  const handleEventMove = async (info: EventDropArg | EventResizeDoneArg) => {
    const id = Number(info.event.extendedProps.taskId ?? info.event.id);
    const task = tasks.find((item) => item.id === id);
    if (task && task.recurrence !== "none") {
      info.revert();
      setError("Изменить время всей повторяющейся серии можно в карточке задачи.");
      return;
    }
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
      const original = tasks.find((item) => item.id === task.id) ?? task;
      if (original.recurrence && original.recurrence !== "none") {
        const occurrence = new Date(task.start_time).toISOString();
        const completed = original.completed_occurrences ?? [];
        const next = completed.includes(occurrence)
          ? completed.filter((date) => date !== occurrence)
          : [...completed, occurrence];
        await api.updateTask(task.id, { completed_occurrences: next });
      } else {
        await api.updateTask(task.id, { is_done: !task.is_done });
      }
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

  const calendarEvents = filteredTasks.flatMap((task) => {
    const meta = CATEGORY_META[task.category];
    return taskOccurrences(task, visibleRange.start, visibleRange.end).map((occurrence) => ({
      id: occurrence.id,
      title: task.title,
      start: occurrence.start,
      end: occurrence.end,
      backgroundColor: isOccurrenceDone(task, occurrence.start)
        ? "var(--event-done-bg)"
        : meta.bg,
      borderColor: "transparent",
      textColor: isOccurrenceDone(task, occurrence.start)
        ? "var(--event-done-text)"
        : meta.text,
      extendedProps: {
        taskId: task.id,
        isDone: isOccurrenceDone(task, occurrence.start),
        stripeColor: isOccurrenceDone(task, occurrence.start) ? "#94A3B8" : meta.color,
        hasReminder: Boolean(task.remind_at && !task.reminder_sent),
      },
    }));
  });

  const renderEventContent = (eventInfo: EventContentArg) => {
    const { isDone, stripeColor, hasReminder } = eventInfo.event.extendedProps;
    return (
      <div
        className="flex items-start gap-1.5 w-full overflow-hidden pl-2 border-l-[3px]"
        style={{ borderLeftColor: stripeColor }}
      >
        <div className="min-w-0 flex-1">
          {eventInfo.timeText && (
            <div className="text-[12px] font-normal opacity-80 leading-tight truncate tabular-nums">
              {eventInfo.timeText}
            </div>
          )}
          <div
            className={`text-[12px] font-medium leading-snug truncate ${
              isDone ? "line-through opacity-75" : ""
            }`}
          >
            {eventInfo.event.title}
          </div>
        </div>
        {hasReminder && !isDone && (
          <span
            title="Установлено напоминание"
            className="shrink-0 mt-1.5 w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: stripeColor }}
          />
        )}
      </div>
    );
  };

  const todayShort = new Date().toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });

  const VIEW_OPTIONS: { id: CalendarViewMode; label: string }[] = [
    { id: "timeGridDay", label: "День" },
    { id: "timeGridWeek", label: "Неделя" },
    { id: "dayGridMonth", label: "Месяц" },
  ];

  return (
    <div className="min-h-dvh bg-[var(--app-bg)] text-[var(--text-primary)] flex flex-col overflow-x-hidden">
      {/* Верхняя панель высотой 64px */}
      <header className="min-h-[64px] bg-[var(--surface)] border-b border-[var(--border)] px-3 lg:px-6 py-2 flex flex-wrap items-center gap-2 lg:gap-4 shrink-0">
        <div className="order-1 flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) setMobileSidebarOpen((open) => !open);
              else setDesktopSidebarOpen((open) => !open);
            }}
            aria-label="\u041f\u0435\u0440\u0435\u043a\u043b\u044e\u0447\u0438\u0442\u044c \u0431\u043e\u043a\u043e\u0432\u0443\u044e \u043f\u0430\u043d\u0435\u043b\u044c"
            className="w-9 h-9 grid place-items-center rounded-[8px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <svg aria-hidden="true" className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path strokeLinecap="round" d="M9 4v16" />
            </svg>
          </button>
          <div className="w-8 h-8 rounded-[8px] bg-[var(--primary)] text-white grid place-items-center shrink-0" aria-hidden="true">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <span className="text-[18px] font-semibold tracking-tight text-[var(--text-primary)]">TaskFlow</span>
        </div>

        <div className="order-3 w-full md:order-2 md:w-auto md:flex-1 min-w-0 flex items-center justify-between md:justify-center gap-1 sm:gap-2">
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" onClick={() => handleNavigate("prev")} aria-label="\u041f\u0440\u0435\u0434\u044b\u0434\u0443\u0449\u0438\u0439 \u043f\u0435\u0440\u0438\u043e\u0434" className="mini-nav-button !w-8 !h-8 !border !border-[var(--border)]">?</button>
            <button type="button" onClick={() => handleNavigate("today")} className="h-8 px-2 sm:px-3 text-[13px] font-medium text-[var(--text-primary)] border border-[var(--border)] rounded-[8px] hover:bg-[var(--surface-muted)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">{ "\u0421\u0435\u0433\u043e\u0434\u043d\u044f" }</button>
            <button type="button" onClick={() => handleNavigate("next")} aria-label="\u0421\u043b\u0435\u0434\u0443\u044e\u0449\u0438\u0439 \u043f\u0435\u0440\u0438\u043e\u0434" className="mini-nav-button !w-8 !h-8 !border !border-[var(--border)]">?</button>
          </div>
          <h1 className="min-w-0 max-w-[112px] sm:max-w-[220px] md:max-w-[280px] truncate text-[16px] md:text-[21px] font-semibold text-[var(--text-primary)] tracking-tight">
            {periodTitle}
          </h1>
          <div role="group" aria-label="\u0412\u0438\u0434 \u043a\u0430\u043b\u0435\u043d\u0434\u0430\u0440\u044f" className="inline-flex p-0.5 bg-[var(--surface-muted)] border border-[var(--border)] rounded-[8px] shrink-0">
            {VIEW_OPTIONS.map((option) => (
              <button key={option.id} type="button" onClick={() => handleViewChange(option.id)} aria-pressed={currentView === option.id} className={`h-7 px-1.5 sm:px-2.5 rounded-[6px] text-[12px] sm:text-[13px] font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${currentView === option.id ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"}`}>
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="order-2 ml-auto md:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button type="button" onClick={() => openCreateModal()} aria-label="\u041d\u043e\u0432\u0430\u044f \u0437\u0430\u0434\u0430\u0447\u0430" className="h-9 px-2.5 sm:px-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-[13px] font-medium rounded-[8px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] inline-flex items-center gap-1.5">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
            <span className="hidden sm:inline">{ "\u0421\u043e\u0437\u0434\u0430\u0442\u044c" }</span>
          </button>
          <button type="button" onClick={toggleTheme} aria-label={theme === "light" ? "\u0412\u043a\u043b\u044e\u0447\u0438\u0442\u044c \u0442\u0451\u043c\u043d\u0443\u044e \u0442\u0435\u043c\u0443" : "\u0412\u043a\u043b\u044e\u0447\u0438\u0442\u044c \u0441\u0432\u0435\u0442\u043b\u0443\u044e \u0442\u0435\u043c\u0443"} aria-pressed={theme === "dark"} className="w-9 h-9 grid place-items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] border border-[var(--border)] rounded-[8px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
            {theme === "light" ? <svg aria-hidden="true" className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M20.5 15.2A8.5 8.5 0 0 1 8.8 3.5 8.5 8.5 0 1 0 20.5 15.2Z" /></svg> : <svg aria-hidden="true" className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="4" /><path strokeLinecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></svg>}
          </button>
          <button type="button" onClick={() => { clearTokens(); setIsAuthenticated(false); }} className="h-9 px-2 sm:px-3 text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-muted)] rounded-[8px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
            { "\u0412\u044b\u0439\u0442\u0438" }
          </button>
        </div>
      </header>

      {/* Рабочая область */}
      <main className="flex-1 w-full p-4 lg:p-6 flex flex-col gap-4">
        {/* Баннер ошибки */}
        {error && (
          <div
            role="alert"
            className="px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] rounded-[8px] flex items-center justify-between gap-3 text-[12px] text-[var(--danger)]"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => loadTasks()}
              className="shrink-0 font-medium underline hover:opacity-80 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
            >
              Повторить
            </button>
          </div>
        )}

        <div className="flex-1 flex flex-col lg:flex-row gap-4 lg:gap-6 items-start">
          {/* Боковая панель: 252px на десктопе, сворачиваемая панель на мобильном */}
          <aside
            className={`${
              mobileSidebarOpen ? "flex" : "hidden"
            } ${desktopSidebarOpen ? "lg:flex" : "lg:hidden"} flex-col gap-4 w-full lg:w-[272px] shrink-0`}
          >
            <section className="sidebar-section" aria-label="Мини-календарь">
              <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)] capitalize">
                  {miniMonthTitle}
                </h2>
                <div className="flex items-center gap-1">
                  <button type="button" aria-label="Предыдущий месяц" onClick={() => miniCalendarRef.current?.getApi().prev()} className="mini-nav-button">‹</button>
                  <button type="button" aria-label="Следующий месяц" onClick={() => miniCalendarRef.current?.getApi().next()} className="mini-nav-button">›</button>
                </div>
              </div>
              <FullCalendar
                ref={miniCalendarRef}
                plugins={[dayGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                headerToolbar={false}
                locale={ruLocale}
                firstDay={1}
                fixedWeekCount={false}
                showNonCurrentDates={true}
                dayHeaderFormat={{ weekday: "narrow" }}
                height="auto"
                dateClick={(info) => handleMiniDateClick(info.dateStr)}
                dayCellClassNames={(info) => {
                  const classes: string[] = [];
                  if (info.isToday) classes.push("mini-today");
                  if (info.date.toDateString() === selectedDate.toDateString()) classes.push("mini-selected");
                  return classes;
                }}
                datesSet={handleMiniDatesSet}
              />
            </section>

            {/* Компактный прогресс и счётчики */}
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Прогресс
                </h2>
                <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                  {completedCount} из {visibleTaskOccurrences.length} ({progressPercent}%)
                </span>
              </div>
              <div className="w-full h-1.5 bg-[var(--surface-muted)] border border-[var(--border)]/60 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--primary)] rounded-full transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {/* Фильтры по категориям */}
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-4">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Категории
                </h2>
                {activeFilter !== "all" && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter("all")}
                    className="text-[12px] text-[var(--primary)] hover:text-[var(--primary-hover)] font-normal cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                  >
                    Сбросить
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setActiveFilter("all")}
                  aria-pressed={activeFilter === "all"}
                  className={`w-full h-9 flex items-center justify-between px-3 rounded-[8px] text-[14px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                    activeFilter === "all"
                      ? "bg-[var(--primary-soft)] text-[var(--primary)] font-medium"
                      : "text-[var(--text-primary)] font-normal hover:bg-[var(--surface-muted)]"
                  }`}
                >
                  <span>Все задачи</span>
                  <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                    {tasks.length}
                  </span>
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
                      className={`w-full h-9 flex items-center justify-between px-3 rounded-[8px] text-[14px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                        isActive
                          ? "bg-[var(--surface-muted)] text-[var(--text-primary)] font-medium border border-[var(--border)]"
                          : "text-[var(--text-primary)] font-normal hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span>{meta.label}</span>
                      </span>
                      <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* План на сегодня */}
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
                  План на сегодня
                </h2>
                <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
                  {todayShort} · {todayTasks.length}
                </span>
              </div>

              {isLoading ? (
                <div className="mt-3 space-y-2" aria-busy="true">
                  <div className="h-9 bg-[var(--surface-muted)] rounded-[8px]" />
                  <div className="h-9 bg-[var(--surface-muted)] rounded-[8px]" />
                </div>
              ) : todayTasks.length === 0 ? (
                <p className="mt-2 text-[12px] text-[var(--text-secondary)]">
                  Задач на сегодня нет.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {todayTasks.map((task) => {
                    const meta = CATEGORY_META[task.category];
                    return (
                      <li
                        key={task.id}
                        className="flex items-start gap-2.5 p-2 rounded-[8px] border border-[var(--border)] hover:bg-[var(--surface-muted)] transition"
                      >
                        <input
                          type="checkbox"
                          checked={isOccurrenceDone(task, new Date(task.start_time))}
                          onChange={() => handleToggleDone(task)}
                          aria-label={`Отметить задачу «${task.title}»`}
                          className="mt-1 w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                        />

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTask(tasks.find((item) => item.id === task.id) ?? task);
                            setSlotRange({
                              start: task.start_time,
                              end: task.end_time,
                            });
                            setModalOpen(true);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                        >
                          <div
                            className={`text-[14px] font-medium leading-snug truncate ${
                              isOccurrenceDone(task, new Date(task.start_time))
                                ? "line-through text-[var(--text-muted)]"
                                : "text-[var(--text-primary)]"
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: meta.color }}
                            />
                            <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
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

          {/* Основная рабочая область календаря */}
          <section className="flex-1 min-w-0 w-full bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-4">
            {/* Единая панель навигации: стрелки, «Сегодня», заголовок периода и «День / Неделя / Месяц» */}
            {isLoading && (
              <div
                className="mb-3 px-3 py-2 rounded-[8px] bg-[var(--surface-muted)] border border-[var(--border)] text-[12px] text-[var(--text-secondary)] flex items-center gap-2"
                role="status"
              >
                <svg
                  className="w-3.5 h-3.5 animate-spin text-[var(--primary)]"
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
              <div className="mb-3 px-3 py-2 rounded-[8px] bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
                <span>
                  Задач пока нет. Выделите интервал в сетке или создайте первую задачу.
                </span>
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="shrink-0 font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                >
                  Создать
                </button>
              </div>
            )}

            {!isLoading && tasks.length > 0 && filteredTasks.length === 0 && (
              <div className="mb-3 px-3 py-2 rounded-[8px] bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-between gap-2 text-[12px] text-[var(--text-secondary)]">
                <span>В выбранной категории задач нет.</span>
                <button
                  type="button"
                  onClick={() => setActiveFilter("all")}
                  className="shrink-0 font-medium text-[var(--primary)] hover:text-[var(--primary-hover)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
                >
                  Показать все
                </button>
              </div>
            )}

            {/* Сетка FullCalendar с горизонтальной прокруткой только внутри контейнера для недели/месяца на узком экране */}
            <div className="w-full overflow-x-auto">
              <div
                className={
                  currentView === "timeGridDay" ? "w-full" : "min-w-[680px] md:min-w-0"
                }
              >
                <FullCalendar
                  ref={calendarRef}
                  plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                  initialView={currentView}
                  headerToolbar={false}
                  locale={ruLocale}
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
                  selectable={true}
                  editable={true}
                  events={calendarEvents}
                  datesSet={handleDatesSet}
                  eventContent={renderEventContent}
                  select={handleDateSelect}
                  eventClick={handleEventClick}
                  eventDrop={handleEventMove}
                  eventResize={handleEventMove}
                  height={window.innerWidth < 768 ? "calc(100dvh - 240px)" : "calc(100dvh - 190px)"}
                  slotMinTime="07:00:00"
                  slotMaxTime="22:00:00"
                />
              </div>
            </div>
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
