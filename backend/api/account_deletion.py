import logging

from django.contrib.admin.models import LogEntry
from django.db import transaction
from django.db.models import Q

from .models import (
    MassRequest,
    OTPRequest,
    ParishGroupMessage,
    PrivateMessage,
    UserProfile,
)

logger = logging.getLogger(__name__)


def _delete_audio_files(files):
    for storage, name in files:
        try:
            storage.delete(name)
        except OSError:
            logger.exception('Could not remove account-deletion audio file.')


def delete_user_account(user):
    audio_files = {}
    phone_numbers = {user.get_username()}

    with transaction.atomic():
        profile = UserProfile.objects.select_for_update().filter(user_id=user.pk).first()
        if profile:
            if profile.phone_number:
                phone_numbers.add(profile.phone_number)

            private_messages = PrivateMessage.objects.filter(
                Q(sender=profile) | Q(recipient=profile)
            ).only('audio')
            group_messages = ParishGroupMessage.objects.filter(sender=profile).only('audio')
            for message in (*private_messages, *group_messages):
                if message.audio and message.audio.name:
                    audio_files[(id(message.audio.storage), message.audio.name)] = (
                        message.audio.storage,
                        message.audio.name,
                    )

        requests = Q(phone__in=phone_numbers)
        if profile:
            requests |= Q(requester=profile)
        MassRequest.objects.filter(requests).delete()
        OTPRequest.objects.filter(phone_number__in=phone_numbers).delete()
        LogEntry.objects.filter(user=user).delete()
        user.delete()
        transaction.on_commit(
            lambda files=tuple(audio_files.values()): _delete_audio_files(files),
            robust=True,
        )
