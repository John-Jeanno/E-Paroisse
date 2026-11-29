import html
import json
from html.parser import HTMLParser
from http.client import HTTPException
from urllib.error import URLError
from urllib.request import urlopen

from .models import LiturgicalReading


class AelfReadingUnavailable(Exception):
    pass


class _TextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        text = ' '.join(data.split())
        if text:
            self.parts.append(text)

    def text(self):
        return html.unescape(' '.join(self.parts))


def _plain_text(content):
    parser = _TextParser()
    parser.feed(content or '')
    return parser.text()


def fetch_and_cache_reading(day):
    source = f'https://api.aelf.org/v1/messes/{day.isoformat()}/romain'
    try:
        with urlopen(source, timeout=20) as response:
            payload = json.load(response)
    except (
        URLError,
        HTTPException,
        TimeoutError,
        OSError,
        UnicodeDecodeError,
        json.JSONDecodeError,
    ) as error:
        raise AelfReadingUnavailable(f'Impossible de récupérer les lectures pour {day}.') from error

    if not isinstance(payload, dict):
        raise AelfReadingUnavailable(f'Réponse AELF invalide pour le {day}.')
    informations = payload.get('informations', {})
    masses = payload.get('messes', [])
    if not isinstance(informations, dict) or not isinstance(masses, list) or not masses:
        raise AelfReadingUnavailable(f'Réponse AELF invalide pour le {day}.')
    mass = next(
        (
            item for item in masses
            if isinstance(item, dict) and item.get('nom') == 'Messe du jour'
        ),
        masses[0],
    )
    if not isinstance(mass, dict):
        raise AelfReadingUnavailable(f'Réponse AELF invalide pour le {day}.')
    readings = mass.get('lectures', [])
    if not isinstance(readings, list):
        raise AelfReadingUnavailable(f'Réponse AELF invalide pour le {day}.')

    sections = []
    for item in readings:
        if not isinstance(item, dict):
            raise AelfReadingUnavailable(f'Réponse AELF invalide pour le {day}.')
        kind = (item.get('type') or '').replace('_', ' ').title()
        title = (item.get('titre') or '').strip()
        content = _plain_text(item.get('contenu'))
        sections.append(f'{kind} : {title}\n{content}'.strip())

    reading, _ = LiturgicalReading.objects.update_or_create(
        date=day,
        defaults={
            'title': informations.get('ligne1') or 'Liturgie du jour',
            'content': '\n\n'.join(section for section in sections if section),
            'source': source,
        },
    )
    return reading