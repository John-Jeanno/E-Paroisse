from django.contrib.auth import authenticate
from rest_framework import serializers, status
from rest_framework.authentication import TokenAuthentication
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from .account_deletion import delete_user_account


class AccountDeletionThrottle(AnonRateThrottle):
    scope = 'account_deletion'

    def get_rate(self):
        return '5/hour'


class AccountDeletionPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)


class PublicAccountDeletionSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=20, trim_whitespace=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)


class AccountDeletionAPIView(APIView):
    authentication_classes = [TokenAuthentication]
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        serializer = AccountDeletionPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data['password']):
            return Response(
                {'detail': 'Le mot de passe est incorrect.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        delete_user_account(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PublicAccountDeletionAPIView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AccountDeletionThrottle]

    def post(self, request):
        serializer = PublicAccountDeletionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            username=serializer.validated_data['phone_number'],
            password=serializer.validated_data['password'],
        )
        if user is None:
            return Response(
                {'detail': 'Le numéro de téléphone ou le mot de passe est incorrect.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        delete_user_account(user)
        return Response(status=status.HTTP_204_NO_CONTENT)
