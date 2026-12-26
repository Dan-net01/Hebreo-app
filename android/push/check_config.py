"""Check Firebase Android configuration without logging credentials."""
import json
import os
import re
from pathlib import Path


def validate(cfg, project, release, pilot=False):
    if not isinstance(cfg, dict) or 'private_key' in cfg or 'type' in cfg:
        raise ValueError('Expected Firebase Android configuration')
    info = cfg.get('project_info')
    if not isinstance(info, dict) or not project or info.get('project_id') != project:
        raise ValueError('Firebase project mismatch')
    if release and project == 'alef-test':
        raise ValueError('Test configuration forbidden for release')
    number = info.get('project_number')
    if not isinstance(number, str) or not re.fullmatch('[0-9]+', number):
        raise ValueError('Invalid sender ID')
    clients = cfg.get('client')
    if not isinstance(clients, list):
        raise ValueError('Missing Android clients')
    package = 'app.alef.study.pilot' if pilot else 'app.alef.study'
    matches = []
    for client in clients:
        data = client.get('client_info', {})
        if data.get('android_client_info', {}).get('package_name') == package:
            matches.append(client)
    if len(matches) != 1:
        raise ValueError('Expected exactly one matching Android client')
    client = matches[0]
    app_id = client['client_info'].get('mobilesdk_app_id')
    if not isinstance(app_id, str) or not re.fullmatch('1:' + number + ':android:[0-9a-fA-F]+', app_id):
        raise ValueError('Android app ID does not match sender')
    keys = client.get('api_key', [])
    if not isinstance(keys, list) or not keys:
        raise ValueError('Missing Android API key')
    key = keys[0].get('current_key')
    if not isinstance(key, str) or not key.strip():
        raise ValueError('Empty Android API key')
    return app_id


def validate_pair(original, pilot, project):
    if project != 'hebreo-alef':
        raise ValueError('Wrong Firebase project')
    original_id = validate(original, project, True)
    pilot_id = validate(pilot, project, True, True)
    if original_id == pilot_id:
        raise ValueError('Pilot must have a distinct Firebase app ID')
    for cfg in (original, pilot):
        if cfg['project_info']['project_number'] != '1059617806544':
            raise ValueError('Unexpected FCM sender')


if __name__ == '__main__':
    import sys
    try:
        cfg = json.loads(Path('google-services.json').read_text(encoding='utf-8'))
        validate(cfg, os.getenv('FCM_PROJECT'), sys.argv[1] == 'release', os.getenv('ALEF_PILOT') == '1')
    except (OSError, ValueError, AttributeError, TypeError, IndexError):
        raise SystemExit('Invalid Firebase configuration. Check project, Android client and sender ID.') from None
