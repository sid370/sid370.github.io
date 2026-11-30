"""Fetch unmodified Satoshi webfonts for website embedding, without vendoring them in Git."""
import hashlib
import io
from pathlib import Path
import urllib.request
import zipfile

SOURCE = 'https://api.fontshare.com/v2/fonts/download/satoshi'
DESTINATION = Path(__file__).resolve().parents[1] / 'public/fonts/satoshi'
# Pin the extracted files: an upstream ZIP can change its container metadata.
FILES = {
    'Satoshi-Variable.woff2': (
        'Satoshi_Complete/Fonts/WEB/fonts/Satoshi-Variable.woff2',
        'e739aff9b4d02c264341d6d4872edcda28e79373aeda936f659566a1cd3eb47f',
    ),
    'Satoshi-VariableItalic.woff2': (
        'Satoshi_Complete/Fonts/WEB/fonts/Satoshi-VariableItalic.woff2',
        'e7b4e0ec5fbb156df444371d62c3506fe6256db6ffb55c4982dddbb44e2de351',
    ),
    'FFL.txt': (
        'Satoshi_Complete/License/FFL.txt',
        '145e7fe2429a3336ba215c070ef722000e01348a3e1baaa127e871bb5012f554',
    ),
}


def matches(path, expected):
    return path.is_file() and hashlib.sha256(path.read_bytes()).hexdigest() == expected


def prepare():
    if all(matches(DESTINATION / name, digest) for name, (_, digest) in FILES.items()):
        print('Satoshi webfonts verified (cached).')
        return

    request = urllib.request.Request(SOURCE, headers={'User-Agent': 'Personal-site-font-build/1.0'})
    maximum_size = 16 * 1024 * 1024
    with urllib.request.urlopen(request, timeout=30) as response:
        archive = response.read(maximum_size + 1)
    if len(archive) > maximum_size:
        raise ValueError('Fontshare archive exceeds the expected size limit.')

    files = {}
    with zipfile.ZipFile(io.BytesIO(archive)) as package:
        for name, (member, expected) in FILES.items():
            if package.getinfo(member).file_size > maximum_size:
                raise ValueError(f'Unexpected size for {name}.')
            data = package.read(member)
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError(f'{name} changed upstream; review the font and license before updating its checksum.')
            files[name] = data

    DESTINATION.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        (DESTINATION / name).write_bytes(data)
    print('Satoshi webfonts downloaded and verified from Fontshare.')


if __name__ == '__main__':
    try:
        prepare()
    except Exception as error:
        raise SystemExit(f'Unable to prepare Satoshi: {error}') from error
