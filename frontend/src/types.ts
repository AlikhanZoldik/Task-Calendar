export type TaskCategory = "work" | "study" | "personal" | "urgent";
export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface Task {
  id: number;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  category: TaskCategory;
  recurrence: TaskRecurrence;
  recurrence_weekday: number | null;
  completed_occurrences: string[];
  is_done: boolean;
  remind_at: string | null;
  reminder_sent: boolean;
}

export interface TaskPayload {
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  category: TaskCategory;
  recurrence: TaskRecurrence;
  recurrence_weekday: number | null;
  completed_occurrences?: string[];
  is_done: boolean;
  remind_at: string | null;
}
