#!/usr/bin/env python3
"""Explicit, additive SIT-only Android callback repair. Dry-run by default."""
import argparse
import copy
import datetime
import json
import os
from pathlib import Path
import subprocess
import urllib.error
import urllib.parse
import urllib.request

REALM = 'arena-sit'
CALLBACK = 'in.arenaops.app://auth/login/callback'
LOGOUT = 'in.arenaops.app://auth/logout'


def configure(request, *, apply=False):
    base = '/admin/realms/' + REALM + '/clients'
    clients = request(base + '?clientId=arena-ui')
    matches = [c for c in clients if c.get('clientId') == 'arena-ui']
    if len(matches) != 1:
        raise RuntimeError('Expected exactly one SIT arena-ui client')
    original = request(base + '/' + urllib.parse.quote(matches[0]['id'], safe=''))
    if original.get('clientId') != 'arena-ui' or original.get('protocol') != 'openid-connect':
        raise RuntimeError('Unexpected client identity/protocol')
    updated = copy.deepcopy(original)
    redirects = updated.get('redirectUris', [])
    if not isinstance(redirects, list):
        raise RuntimeError('Unexpected redirect format')
    if CALLBACK not in redirects:
        updated['redirectUris'] = [*redirects, CALLBACK]
    attributes = updated.setdefault('attributes', {})
    logout = attributes.get('post.logout.redirect.uris', '')
    if not isinstance(logout, str):
        raise RuntimeError('Unexpected logout redirect format')
    entries = list(filter(None, logout.split('##')))
    if LOGOUT not in entries:
        attributes['post.logout.redirect.uris'] = '##'.join([*entries, LOGOUT])
    changed = original != updated
    if changed and apply:
        request(base + '/' + urllib.parse.quote(original['id'], safe=''), 'PUT', updated)
    return dict(changed=changed, applied=changed and apply, realm=REALM, clientId='arena-ui',
                before=dict(redirectUris=original.get('redirectUris', []),
                            postLogoutRedirects=original.get('attributes', {}).get('post.logout.redirect.uris', '')),
                after=dict(redirectUris=updated.get('redirectUris', []),
                           postLogoutRedirects=attributes.get('post.logout.redirect.uris', '')))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--url', default='http://127.0.0.1:19091/auth')
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--container-env', action='store_true', help='Read existing sit-keycloak bootstrap credentials in memory')
    args = parser.parse_args()
    url = urllib.parse.urlsplit(args.url)
    if (url.scheme != 'http' or url.hostname not in ('127.0.0.1', 'localhost')
            or url.port != 19091 or url.path.rstrip('/') != '/auth'
            or url.username or url.password or url.query or url.fragment):
        raise RuntimeError('Use only the private SIT loopback admin URL on port 19091')
    env = dict(os.environ)
    if args.container_env:
        values = json.loads(subprocess.check_output(
            ['docker', 'inspect', '--format', '{{json .Config.Env}}', 'sit-keycloak'], text=True))
        container = dict(v.split('=', 1) for v in values if '=' in v)
        env = {**container, **env}
    if env.get('KC_ADMIN_CLIENT_ID') and env.get('KC_ADMIN_CLIENT_SECRET'):
        credentials = dict(grant_type='client_credentials', client_id=env['KC_ADMIN_CLIENT_ID'],
                           client_secret=env['KC_ADMIN_CLIENT_SECRET'])
    else:
        user = next((env[k] for k in ('KC_BOOTSTRAP_ADMIN_USERNAME', 'KEYCLOAK_ADMIN', 'KC_ADMIN_USERNAME') if env.get(k)), None)
        password = next((env[k] for k in ('KC_BOOTSTRAP_ADMIN_PASSWORD', 'KEYCLOAK_ADMIN_PASSWORD', 'KC_ADMIN_PASSWORD') if env.get(k)), None)
        if not user or not password:
            raise RuntimeError('Existing SIT administrator credentials are required')
        # Private admin management only. No application grant/client setting changes.
        credentials = dict(grant_type='password', client_id='admin-cli', username=user, password=password)
    request = urllib.request.Request(args.url.rstrip('/')+'/realms/master/protocol/openid-connect/token',
                                     data=urllib.parse.urlencode(credentials).encode())
    with urllib.request.urlopen(request, timeout=15) as response:
        token = json.load(response)['access_token']
    def call(path, method='GET', data=None):
        request = urllib.request.Request(args.url.rstrip('/')+path, method=method,
            data=json.dumps(data).encode() if data is not None else None,
            headers={'Authorization':'Bearer '+token, 'Content-Type':'application/json'})
        with urllib.request.urlopen(request, timeout=15) as response:
            return None if response.status == 204 else json.load(response)
    # Save an exact allowlist snapshot before applying; it contains no credentials.
    preview = configure(call)
    if args.apply and preview['changed']:
        directory = Path.home()/'.local/state/arenaops'
        directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        backup = directory/('android-sit-redirects-'+datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'.json')
        fd = os.open(backup, os.O_WRONLY|os.O_CREAT|os.O_EXCL, 0o600)
        with os.fdopen(fd, 'w') as output:
            json.dump(preview, output, indent=2)
    result = configure(call, apply=args.apply)
    if args.apply:
        verified = configure(call)
        if verified['changed']:
            raise RuntimeError('Read-back verification failed')
        result['verified'] = True
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Do not print HTTP/provider bodies or credential-bearing exception URLs.
        print(json.dumps(dict(error=type(error).__name__, status=getattr(error, 'code', None))))
        raise SystemExit(1)
