from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, viewsets
from .models import Task
from .serializers import RegisterSerializer, TaskSerializer

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    # This endpoint only creates users; it must never expose an enumerable user queryset.
    queryset = User.objects.none()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self): # type: ignore
        return Task.objects.filter(user_id=self.request.user.pk)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
