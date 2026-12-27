import sys, zipfile, pathlib, os, re, copy, hashlib, tomllib
mode, filename, archive, output = sys.argv[1:]
out=pathlib.Path(output)
targets=['assets/lan.js','assets/online.js','assets/play.js']
def checked(z):
    if len(set(z.namelist()))!=len(z.infolist()): raise ValueError('Duplicate ZIP names')
    if sum(i.file_size for i in z.infolist())>350*1024**2: raise ValueError('Archive exceeds test limit')
    bad=z.testzip()
    if bad: raise ValueError('Corrupt entry '+bad)
def digest(b):
    return hashlib.sha256(b).hexdigest()
if mode=='inspect':
    root=pathlib.Path(archive)
    cfg=tomllib.loads((root/'wrangler.toml').read_text(encoding='utf-8-sig'))
    if cfg['main']!='worker.js': raise ValueError('Unexpected entrypoint')
    names={b['name']:b['class_name'] for b in cfg['durable_objects']['bindings']}
    if names.get('ROOMS')!='Room' or names.get('ACCOUNTS')!='Accounts': raise ValueError('Confirm bindings')
    with zipfile.ZipFile(filename) as z:
        checked(z)
        for f in ['classes.dex','AndroidManifest.xml','assets/engine.js','assets/physics.js','assets/index.html']+targets:
            print(f,digest(z.read(f)))
        for f in targets:
            (out/f.split('/')[-1]).write_bytes(z.read(f))
        print('LAN bridge markers', [s for s in ('Socket','DatagramSocket','setTcpNoDelay','HttpURLConnection','ServerSocket','evaluateJavascript') if s.encode() in z.read('classes.dex')])
elif mode=='build':
    with zipfile.ZipFile(filename) as z,zipfile.ZipFile(out/'unsigned.apk','x') as result:
        for entry in z.infolist():
            f=entry.filename
            if re.match(r'^META-INF/(?:MANIFEST\.MF|[^/]+\.(?:SF|RSA|DSA|EC)|SIG-[^/]+)$',f,re.I):continue
            data=(out/f.split('/')[-1]).read_bytes() if f in targets else z.read(entry)
            info=copy.copy(entry)
            info.extra=b''
            result.writestr(info,data)
    with zipfile.ZipFile(out/'unsigned.apk') as z,zipfile.ZipFile(filename) as original:
        checked(z)
        for f in z.namelist():
            if f not in targets and z.read(f)!=original.read(f): raise ValueError('Unexpected change '+f)
        print('Verified unsigned APK contents')
        # Build an isolated browser fixture for UI tests, with no native binary.
        dest=(out/'web').resolve()
        for f in z.namelist():
            if not f.startswith('assets/') or f.endswith('/'):continue
            rel=f[len('assets/'):]
            if ':' in rel or '\\' in rel or '..' in rel.split('/'):raise ValueError('Unexpected asset path')
            path=(dest/rel).resolve()
            if not path.is_relative_to(dest):raise ValueError('Path outside web fixture')
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(z.read(f))
