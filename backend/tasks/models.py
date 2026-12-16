from django.conf import settings
from django.db import models


class Task(models.Model):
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
    is_done = models.BooleanField(default=False)
    remind_at = models.DateTimeField(null=True, blank=True)
    reminder_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["start_time"]

    def __str__(self):
        return f"{self.title} ({self.start_time})"
