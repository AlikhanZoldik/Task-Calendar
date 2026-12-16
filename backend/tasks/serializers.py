from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import serializers
from .models import Task


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email", ""),
            password=validated_data["password"],
        )


class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = (
            "id",
            "title",
            "description",
            "start_time",
            "end_time",
            "category",
            "recurrence",
            "recurrence_weekday",
            "completed_occurrences",
            "is_done",
            "remind_at",
            "reminder_sent",
        )
        read_only_fields = ("id", "reminder_sent")

    def validate(self, attrs):
        start = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end = attrs.get("end_time", getattr(self.instance, "end_time", None))
        if start and end and end < start:
            raise serializers.ValidationError("Время окончания не может быть раньше начала.")
        recurrence = attrs.get("recurrence", getattr(self.instance, "recurrence", "none"))
        if recurrence == "weekly":
            weekday = attrs.get(
                "recurrence_weekday",
                getattr(self.instance, "recurrence_weekday", None),
            )
            if weekday is None and start:
                attrs["recurrence_weekday"] = timezone.localtime(start).weekday()
        else:
            attrs["recurrence_weekday"] = None
        return attrs

    def update(self, instance, validated_data):
        new_remind_at = validated_data.get("remind_at", instance.remind_at)
        if new_remind_at != instance.remind_at:
            instance.reminder_sent = bool(new_remind_at and new_remind_at <= timezone.now())
        return super().update(instance, validated_data)
