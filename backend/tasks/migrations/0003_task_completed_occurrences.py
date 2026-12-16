from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("tasks", "0002_task_recurrence")]

    operations = [
        migrations.AddField(
            model_name="task",
            name="completed_occurrences",
            field=models.JSONField(blank=True, default=list),
        ),
    ]
