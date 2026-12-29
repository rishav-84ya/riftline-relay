"""Check the original signed release and its web sources. No APK modifications."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile
root = Path(__file__).resolve().parents[1]
apk = root / 'Rift-Rush-Fixed.apk'
if sha256(apk.read_bytes()).hexdigest() != '9950e9586657c2c27189acdc100d79bcc1d9a91940571d0267fd7999ed49cc6e':
    raise SystemExit('Unexpected release digest')
with ZipFile(apk) as z:
    if z.testzip() or len(set(z.namelist())) != len(z.namelist()):
        raise SystemExit('Invalid ZIP')
    files = {n[7:] for n in z.namelist() if n.startswith('assets/') and n.endswith(('.js','.css','.html'))}
    web = root / 'web'
    if files != {p.name for p in web.iterdir() if p.suffix in ('.js','.css','.html')}:
        raise SystemExit('Web file list differs')
    for name in sorted(files):
        if (web/name).read_bytes().replace(b'\r\n', b'\n') != z.read('assets/'+name).replace(b'\r\n', b'\n'):
            raise SystemExit('Asset mismatch: '+name)
    print('PASS release SHA-256, ZIP,', len(files), 'web assets')
