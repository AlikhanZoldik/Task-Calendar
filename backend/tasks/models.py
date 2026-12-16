from django.conf import settings
from django.db import models


class Task(models.Model):
    RECURRENCE_CHOICES = [
        ("none", "Не повторять"),
        ("daily", "Каждый день"),
        ("weekly", "Каждую неделю"),
        ("monthly", "Каждый месяц"),
        ("yearly", "Каждый год"),
    ]
    WEEKDAY_CHOICES = [
        (0, "Понедельник"),
        (1, "Вторник"),
        (2, "Среда"),
        (3, "Четверг"),
        (4, "Пятница"),
        (5, "Суббота"),
        (6, "Воскресенье"),
    ]
    CATEGORY_CHOICES = [
        ("work", "Работа"),
        ("study", "Учёба"),
        ("personal", "Личное"),
        ("urgent", "Срочное"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="tasks",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default="work")
    recurrence = models.CharField(max_length=10, choices=RECURRENCE_CHOICES, default="none")
    recurrence_weekday = models.PositiveSmallIntegerField(
        choices=WEEKDAY_CHOICES, null=True, blank=True
    )
    completed_occurrences = models.JSONField(default=list, blank=True)
    is_done = models.BooleanField(default=False)
    remind_at = models.DateTimeField(null=True, blank=True)
    reminder_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["start_time"]

    def __str__(self):
        return f"{self.title} ({self.start_time})"
