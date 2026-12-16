import logging
from celery import shared_task
from django.utils import timezone
from .models import Task

logger = logging.getLogger(__name__)


@shared_task
def send_task_reminders():
    now = timezone.now()
    due_tasks = Task.objects.select_related("user").filter(
        is_done=False,
        reminder_sent=False,
        remind_at__isnull=False,
        remind_at__lte=now,
    )

    count = 0
    for task in due_tasks:
        logger.warning(
            "[НАПОМИНАНИЕ] Пользователь: %s | Задача: '%s' | Начало: %s",
            task.user.username,
            task.title,
            timezone.localtime(task.start_time).strftime("%d.%m.%Y %H:%M"),
        )
        task.reminder_sent = True
        task.save(update_fields=["reminder_sent"])
        count += 1

    return f"Отправлено напоминаний: {count}"