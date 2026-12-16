from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tasks", "0001_initial")]

    operations = [
        migrations.AddField(
            model_name="task",
            name="recurrence",
            field=models.CharField(
                choices=[
                    ("none", "Не повторять"),
                    ("daily", "Каждый день"),
                    ("weekly", "Каждую неделю"),
                    ("monthly", "Каждый месяц"),
                    ("yearly", "Каждый год"),
                ],
                default="none",
                max_length=10,
            ),
        ),
        migrations.AddField(
            model_name="task",
            name="recurrence_weekday",
            field=models.PositiveSmallIntegerField(
                blank=True,
                choices=[
                    (0, "Понедельник"),
                    (1, "Вторник"),
                    (2, "Среда"),
                    (3, "Четверг"),
                    (4, "Пятница"),
                    (5, "Суббота"),
                    (6, "Воскресенье"),
                ],
                null=True,
            ),
        ),
    ]
