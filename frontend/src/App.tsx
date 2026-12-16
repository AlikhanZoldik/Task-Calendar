import { useCallback, useEffect, useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid";
import interactionPlugin from "@fullcalendar/interaction";
import type { DateSelectArg, EventClickArg, EventDropArg } from "@fullcalendar/core";
import type { EventResizeDoneArg } from "@fullcalendar/interaction";
import ruLocale from "@fullcalendar/core/locales/ru";
import { api, clearTokens, getAccessToken } from "./api";
import type { Task, TaskCategory, TaskPayload } from "./types";
import { AuthForm } from "./components/AuthForm";
import { TaskModal } from "./components/TaskModal";

const CATEGORY_COLORS: Record<TaskCategory, string> = {
  work: "#2563eb",
  study: "#7c3aed",
  personal: "#059669",
  urgent: "#dc2626",
};

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(getAccessToken()));
  const [tasks, setTasks] = useState<Task[]>([]);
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

    try {
      await api.updateTask(id, {
        start_time: info.event.start.toISOString(),
        end_time: end.toISOString(),
      });
      await loadTasks();
    } catch {
      info.revert();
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

  const calendarEvents = tasks.map((task) => ({
    id: String(task.id),
    title: task.is_done ? `✓ ${task.title}` : task.title,
    start: task.start_time,
    end: task.end_time,
    backgroundColor: task.is_done ? "#94a3b8" : CATEGORY_COLORS[task.category],
    borderColor: task.is_done ? "#94a3b8" : CATEGORY_COLORS[task.category],
  }));

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-slate-800">Расписание задач</h1>
          <span className="text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full font-medium">
            Задач: {tasks.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              const now = new Date();
              const later = new Date(now.getTime() + 3600000);
              setSelectedTask(null);
              setSlotRange({ start: now.toISOString(), end: later.toISOString() });
              setModalOpen(true);
            }}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg"
          >
            + Добавить задачу
          </button>

          <button
            onClick={() => {
              clearTokens();
              setIsAuthenticated(false);
            }}
            className="px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
          >
            Выйти
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView="timeGridWeek"
            locale={ruLocale}
            headerToolbar={{
              left: "prev,next today",
              center: "title",
              right: "dayGridMonth,timeGridWeek,timeGridDay",
            }}
            selectable={true}
            editable={true}
            events={calendarEvents}
            select={handleDateSelect}
            eventClick={handleEventClick}
            eventDrop={handleEventMove}
            eventResize={handleEventMove}
            height="auto"
          />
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
