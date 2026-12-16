export type TaskCategory = "work" | "study" | "personal" | "urgent";

export interface Task {
  id: number;
  title: string;
  description: string;
  start_time: string;
  end_time: string;
  category: TaskCategory;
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
  is_done: boolean;
  remind_at: string | null;
}