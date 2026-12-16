import { useState } from "react";
import { api, setTokens } from "../api";

interface AuthFormProps {
  onSuccess: () => void;
}

export function AuthForm({ onSuccess }: AuthFormProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (registerMode: boolean) => {
    setIsRegister(registerMode);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (isRegister) {
        await api.register(username.trim(), email.trim(), password);
      }
      const tokens = await api.login(username.trim(), password);
      setTokens(tokens.access, tokens.refresh);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось выполнить вход");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[var(--app-bg)] text-[var(--text-primary)] grid grid-cols-1 lg:grid-cols-2">
      {/* Левая колонка: короткое описание продукта на нейтральном фоне (только на широком экране) */}
      <div className="hidden lg:flex flex-col justify-between bg-[var(--surface-muted)] border-r border-[var(--border)] p-8 xl:p-12">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[8px] bg-[var(--primary)] text-white flex items-center justify-center shrink-0">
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
          <span className="text-[18px] font-[650] tracking-tight text-[var(--text-primary)]">
            TaskFlow
          </span>
        </div>

        <div className="max-w-[420px] space-y-6">
          <div className="space-y-3">
            <h1 className="text-[22px] font-semibold leading-snug text-[var(--text-primary)]">
              Рабочий календарь и расписание задач в одном окне
            </h1>
            <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Планируйте задачи по часам, распределяйте дела по категориям и отслеживайте
              выполнение без лишнего визуального шума.
            </p>
          </div>

          <ul className="space-y-3 border-t border-[var(--border)] pt-6 text-[14px] text-[var(--text-secondary)]">
            <li className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[var(--primary)] shrink-0" />
              <span>Наглядная сетка на день, неделю и месяц с переносом событий</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#059669] shrink-0" />
              <span>Фильтрация по категориям и быстрый контроль задач на сегодня</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#7C3AED] shrink-0" />
              <span>Фоновые напоминания о предстоящих задачах через Celery</span>
            </li>
          </ul>
        </div>

        <p className="text-[12px] text-[var(--text-muted)]">
          TaskFlow Calendar
        </p>
      </div>

      {/* Правая колонка: компактная форма (на мобильном — на всю ширину с отступами 20px) */}
      <div className="flex flex-col justify-center items-center px-[20px] py-6">
        <div className="w-full max-w-[400px] bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-6">
          {/* Шапка формы */}
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-[8px] bg-[var(--primary)] text-white flex items-center justify-center shrink-0">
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
            <div>
              <div className="text-[18px] font-[650] leading-tight text-[var(--text-primary)]">
                TaskFlow
              </div>
              <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                {isRegister ? "Создание учётной записи" : "Вход в рабочее пространство"}
              </p>
            </div>
          </div>

          {/* Переключатель Вход / Регистрация */}
          <div
            role="tablist"
            aria-label="Режим авторизации"
            className="grid grid-cols-2 p-1 bg-[var(--surface-muted)] border border-[var(--border)] rounded-[8px] mb-4"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isRegister}
              onClick={() => switchMode(false)}
              className={`h-[36px] text-[14px] font-medium rounded-[6px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                !isRegister
                  ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Вход
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isRegister}
              onClick={() => switchMode(true)}
              className={`h-[36px] text-[14px] font-medium rounded-[6px] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                isRegister
                  ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--border)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Регистрация
            </button>
          </div>

          {/* Сообщение об ошибке */}
          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-[8px] bg-[#FEF2F2] border border-[#FECACA] text-[var(--danger)] text-[12px] leading-relaxed"
            >
              {error}
            </div>
          )}

          {/* Форма */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="auth-username"
                className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
              >
                Имя пользователя
              </label>
              <input
                id="auth-username"
                type="text"
                required
                autoComplete="username"
                placeholder="Введите логин"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50 transition"
              />
            </div>

            {isRegister && (
              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
                >
                  Электронная почта
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50 transition"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[14px] font-medium text-[var(--text-primary)] mb-2"
              >
                Пароль
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={isRegister ? "new-password" : "current-password"}
                placeholder="Минимум 6 символов"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-[8px] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--primary)] focus:ring-3 focus:ring-[var(--focus-ring)]/50 transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-[44px] bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white text-[14px] font-medium rounded-[8px] transition disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[var(--focus-ring)] inline-flex items-center justify-center gap-2"
            >
              {loading && (
                <svg
                  className="w-4 h-4 animate-spin"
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
              )}
              <span>
                {loading
                  ? isRegister
                    ? "Создание аккаунта..."
                    : "Вход..."
                  : isRegister
                  ? "Создать аккаунт"
                  : "Войти"}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}