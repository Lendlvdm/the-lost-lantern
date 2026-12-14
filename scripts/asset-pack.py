#!/usr/bin/env python3
"""Art packs (see docs/asset-pack/): check them, then bring them into a campaign.

  python3 -I scripts/asset-pack.py check  incoming/lost-lantern-assets-1.zip [...]
  python3 -I scripts/asset-pack.py ingest incoming/lost-lantern-assets-*.zip
  python3 -I scripts/asset-pack.py build  [campaign]       # regenerate code from what's already ingested

Packs are untrusted data: zips are unpacked into a fresh temporary folder after a path check, files are
read as data only, and nothing inside a pack is ever run. `ingest` refuses a pack that fails `check`.

Ingested files go to src/campaigns/<campaign>/art/<slot>.<ext>, except DM-only art, which goes to
art/dm/dm.<slot>.<ext>. art/packs.json records every slot (later packs replace earlier ones), and from it
`build` writes art-pack.ts (public art), art-pack-reveal.ts (art of things the DM reveals, imported only by
dm-content.ts) and art-pack-dm.ts (DM-only art, imported only by the DM's code). Slots no pack fills keep the campaign's vector art.
"""
import hashlib, json, re, shutil, sys, tempfile, zipfile
from pathlib import Path
from PIL import Image

REPO = Path(__file__).resolve().parent.parent

FACES = ['bram', 'snik', 'pip', 'cinder', 'morwen', 'tamsin', 'hobb']
HEROES = ['maren-holt', 'grug-ashfoot', 'tess-quickfingers', 'faelin-ashwood', 'brother-odo', 'seraphine-vale',
          'pemberton-fizzlewick', 'ember', 'wren-blackthorn', 'lark-merriweather', 'moss', 'sister-juniper']
MONSTERS = ['goblin', 'wolf', 'leader', 'armour', 'whisper', 'morwen']

# slot -> (folder, (w, h) or None for SVG viewBox, ext, alpha required, budget bytes)
K = 1000
SLOTS = {}
def add(slot, folder, size, ext, alpha, budget): SLOTS[slot] = (folder, size, ext, alpha, budget)
for s, a, sz in [('sky', False, (2400, 1120)), ('far', True, (2400, 1120)), ('village', True, (2400, 1120)),
                 ('glow', True, (2400, 1120)), ('mist', True, (3600, 1120)), ('front', True, (2400, 1120))]:
    add(f'scene.{s}', 'scene', sz, 'webp', a, 600 * K)
add('map.base', 'map', (2000, 1400), 'webp', False, 600 * K)
for f in ['forest', 'fen', 'veil']: add(f'map.fog.{f}', 'map', (2000, 1400), 'webp', True, 600 * K)
add('map.town', 'map', (400, 320), 'webp', True, 300 * K)
add('map.tower', 'map', (160, 260), 'webp', True, 300 * K)
add('tower.cutaway', 'tower', (640, 800), 'webp', False, 300 * K)
add('tower.fog', 'tower', (640, 800), 'webp', True, 300 * K)
add('tower.glow', 'tower', (640, 800), 'webp', True, 300 * K)
for n in range(1, 5): add(f'tower.floor.{n}', 'tower', (1200, 600), 'webp', False, 300 * K)
for f in FACES:
    add(f'face.{f}.portrait', 'faces', (1200, 900), 'webp', False, 300 * K)
    add(f'face.{f}.avatar', 'faces', (256, 256), 'webp', False, 60 * K)
    add(f'face.{f}.silhouette', 'faces', (1200, 900), 'webp', True, 300 * K)
add('face.cinder.blink', 'faces', (1200, 900), 'webp', True, 300 * K)
add('item.shard', 'items', (1024, 1024), 'webp', True, 300 * K)
add('item.shard.glow', 'items', (1024, 1024), 'webp', True, 300 * K)
for h in HEROES:
    add(f'hero.{h}.portrait', 'heroes', (900, 1200), 'webp', False, 300 * K)
    add(f'hero.{h}.token', 'heroes', (256, 256), 'webp', False, 60 * K)
add('paper.parchment', 'paper', (1024, 1024), 'webp', False, 300 * K)
add('handout.diary', 'paper', (1600, 1000), 'webp', False, 600 * K)
add('item.hymn', 'items', (1024, 1024), 'webp', True, 300 * K)
add('item.potion', 'items', (1024, 1024), 'webp', True, 300 * K)
add('item.drawing', 'items', (1024, 1024), 'webp', True, 300 * K)
add('item.badge', 'items', (1024, 1024), 'webp', True, 300 * K)
for item in ['rope', 'cheese', 'seeds', 'healer', 'caltrops', 'torch', 'charm']:
    add(f'item.{item}', 'items', (1024, 1024), 'webp', True, 300 * K)
for m in MONSTERS:
    add(f'monster.{m}.token', 'monsters', (256, 256), 'webp', False, 60 * K)
    add(f'monster.{m}.portrait', 'monsters', (1600, 900), 'webp', False, 600 * K)
for n in range(1, 6): add(f'act.{n}.backdrop', 'acts', (1920, 1080), 'webp', False, 600 * K)
for e in ['helped', 'fought', 'fell']: add(f'ending.{e}', 'endings', (1920, 1080), 'webp', False, 600 * K)
add('map.token', 'ui', (64, 64), 'svg', True, 60 * K)
add('map.compass', 'ui', (120, 140), 'svg', True, 60 * K)
add('ui.d20', 'ui', (100, 100), 'svg', True, 60 * K)
add('ui.grain', 'ui', (512, 512), 'png', True, 600 * K)
add('ui.undiscovered', 'ui', (1200, 900), 'webp', False, 300 * K)
add('app.icon', 'ui', (1024, 1024), 'png', False, 1900 * K)
add('scene.village.blink', 'scene', (2400, 1120), 'webp', True, 600 * K)

PRESETS = {'drift', 'flicker', 'pulse', 'float', 'sway', 'parallax', 'blink'}
VIS = {'public', 'on-reveal', 'dm'}
MUST_DM = re.compile(r'^monster\.whisper\.')
MUST_NOT_PUBLIC = re.compile(r'^(face\.|item\.|handout\.|tower\.|act\.|ending\.|monster\.)')
EXTRA_OK = {'README.md', 'PROMPTS.md', 'contact-sheet.jpg', 'manifest.json'}

def corners_transparent(im):
    a = im.getchannel('A'); w, h = im.size
    return all(a.getpixel(p) < 8 for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)])

def check(root: Path):
    errs, warns = [], []
    m = json.loads((root / 'manifest.json').read_text())
    if m.get('schema') != 'thornwick-asset-pack/1': errs.append(f'schema is {m.get("schema")!r}')
    seen, listed = set(), set()
    for a in m['assets']:
        slot = a.get('slot', '?'); f = root / a.get('file', '')
        if slot not in SLOTS: errs.append(f'{slot}: not a known slot'); continue
        if slot in seen: errs.append(f'{slot}: listed twice')
        seen.add(slot); listed.add(a['file'])
        folder, size, ext, alpha, budget = SLOTS[slot]
        if a['file'] != f'{folder}/{slot}.{ext}': warns.append(f'{slot}: file is {a["file"]}, expected {folder}/{slot}.{ext}')
        if not f.is_file(): errs.append(f'{slot}: file missing'); continue
        data = f.read_bytes()
        if len(data) != a.get('bytes'): errs.append(f'{slot}: bytes {a.get("bytes")} but file has {len(data)}')
        if hashlib.sha256(data).hexdigest() != a.get('sha256'): errs.append(f'{slot}: sha256 does not match')
        if len(data) > budget: errs.append(f'{slot}: {len(data)//1000} KB is over the {budget//1000} KB budget')
        vis = a.get('visibility')
        if vis not in VIS: errs.append(f'{slot}: visibility {vis!r}')
        if MUST_DM.match(slot) and vis != 'dm': errs.append(f'{slot}: must be dm, is {vis}')
        if MUST_NOT_PUBLIC.match(slot) and vis == 'public': errs.append(f'{slot}: spoiler-gated slot marked public')
        an = a.get('animation')
        if an and an.get('preset') not in PRESETS: errs.append(f'{slot}: animation preset {an.get("preset")!r}')
        if not a.get('alt') or len(a['alt']) < 12: warns.append(f'{slot}: weak alt text')
        if ext == 'svg':
            t = data.decode('utf-8', 'replace')
            for bad in ['<script', '<style', '<image', '<foreignObject', 'javascript:', 'xlink:href="http', 'href="http']:
                if bad.lower() in t.lower(): errs.append(f'{slot}: SVG contains {bad}')
            if re.search(r'\son[a-z]+\s*=', t, re.I): errs.append(f'{slot}: SVG has an event handler attribute')
            root_tag = re.search(r'<svg[^>]*>', t)
            if not root_tag: errs.append(f'{slot}: no <svg> root'); continue
            vb = re.search(r'viewBox="([^"]+)"', root_tag.group(0))
            if not vb or [float(x) for x in vb.group(1).split()][2:] != list(size): errs.append(f'{slot}: viewBox {vb and vb.group(1)} != 0 0 {size[0]} {size[1]}')
            if re.search(r'\s(width|height)=', root_tag.group(0)): warns.append(f'{slot}: width/height on the root')
            for i in re.findall(r'\sid="([^"]+)"', t):
                if not i.startswith(slot.replace('.', '-')): errs.append(f'{slot}: id {i!r} is not prefixed')
            continue
        im = Image.open(f)
        if (im.format or '').lower() != ext: errs.append(f'{slot}: is {im.format}, not {ext}')
        if im.size != size: errs.append(f'{slot}: {im.size[0]}x{im.size[1]}, expected {size[0]}x{size[1]}')
        if (a.get('width'), a.get('height')) != im.size: errs.append(f'{slot}: manifest says {a.get("width")}x{a.get("height")}')
        has_a = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
        if alpha:
            if not has_a: errs.append(f'{slot}: needs transparency, has none')
            elif not corners_transparent(im.convert('RGBA')) and not slot.startswith(('scene.mist', 'map.fog.veil', 'scene.front', 'scene.village', 'ui.grain', 'scene.far')):
                warns.append(f'{slot}: corners are not transparent')
        if bool(a.get('alpha')) != has_a: warns.append(f'{slot}: manifest alpha={a.get("alpha")} but file alpha={has_a}')
    for p in root.rglob('*'):
        rel = p.relative_to(root).as_posix()
        if p.is_file() and rel not in listed and rel not in EXTRA_OK: errs.append(f'unlisted file {rel}')
    total = sum(p.stat().st_size for p in root.rglob('*') if p.is_file() and p.name not in EXTRA_OK)
    return m, errs, warns, total

def unpack(src: Path, into: Path) -> Path:
    """Unpack a zip into an empty folder after checking every path; return the pack's top folder."""
    if src.is_dir(): return next(src.glob('lost-lantern-assets-*'), src) if not (src / 'manifest.json').exists() else src
    with zipfile.ZipFile(src) as z:
        for i in z.infolist():
            n = i.filename
            if n.startswith(('/', '\\')) or '..' in Path(n).parts or ':' in n or (i.external_attr >> 16) & 0o170000 == 0o120000:
                raise SystemExit(f'{src.name}: unsafe path in zip: {n!r}')
        if sum(i.file_size for i in z.infolist()) > 200_000_000: raise SystemExit(f'{src.name}: unpacks to over 200 MB')
        z.extractall(into)
    tops = [p for p in into.iterdir() if p.is_dir()]
    return tops[0] if len(tops) == 1 and not (into / 'manifest.json').exists() else into

def slug_ts(slot): return re.sub(r'[^a-zA-Z0-9]', '_', slot)

# Pictures of things the DM reveals (faces, items, handouts, endings, the tower and the tower on the map). Their slot names, file names and
# alt text name them, so they stay out of art-pack.ts (in every phone's download): art-pack-reveal.ts is imported only
# by dm-content.ts, and the DM's device sends each picture with the thing it belongs to once that is revealed.
REVEALED = ('face.', 'item.', 'handout.', 'ending.', 'tower.', 'map.tower')
# Silhouettes of faces not met yet: no longer shown (#9), so not built into the app. packs.json keeps them.
UNUSED = re.compile(r'^face\.[^.]+\.silhouette$')

def build(campaign: str):
    """Write art-pack.ts, art-pack-reveal.ts and art-pack-dm.ts from art/packs.json."""
    cdir = REPO / 'src/campaigns' / campaign
    rec = json.loads((cdir / 'art/packs.json').read_text()) if (cdir / 'art/packs.json').exists() else {}
    HEAD = {'art': 'Public art, in every phone\'s download. Revealable art is in art-pack-reveal.ts, DM-only art in art-pack-dm.ts.',
            'revealArt': 'Art of things the DM reveals: import this module only from dm-content.ts (see REVEALED in the script).',
            'dmArt': 'DM-only art: import this module only from DM code (dm.ts / dm-tools.ts).'}
    def module(entries, name):
        lines = ['// Generated by scripts/asset-pack.py from art/packs.json. Do not edit by hand.',
                 '// ' + HEAD[name],
                 "import type { ArtSet } from '../types';"]
        body = []
        for slot, a in sorted(entries.items()):
            v = 'a_' + slug_ts(slot)
            # Only public art may be inlined into the code: anything else would be readable in it before its time.
            lines.append(f"import {v} from './art/{a['path']}{'' if name == 'art' else '?no-inline'}';")
            meta = {k: a[k] for k in ('w', 'h', 'alt', 'vis', 'z', 'anchor', 'anim', 'textBox', 'frame') if a.get(k) is not None}
            body.append(f"  {json.dumps(slot)}: {{ src: {v}, ...{json.dumps(meta, ensure_ascii=False)} }},")
        lines.append(f"\nexport const {name}: ArtSet = {{")
        lines += body + ['};', '']
        return '\n'.join(lines)
    used = {k: v for k, v in rec.items() if v['path'] is not None and not UNUSED.match(k)}
    reveal = {k: v for k, v in used.items() if v['vis'] != 'dm' and k.startswith(REVEALED)}
    pub = {k: v for k, v in used.items() if v['vis'] != 'dm' and k not in reveal}
    dm = {k: v for k, v in used.items() if v['vis'] == 'dm'}
    (cdir / 'art-pack.ts').write_text(module(pub, 'art'))
    (cdir / 'art-pack-reveal.ts').write_text(module(reveal, 'revealArt'))
    (cdir / 'art-pack-dm.ts').write_text(module(dm, 'dmArt'))
    print(f'build: {len(pub)} public slots in art-pack.ts, {len(reveal)} revealable in art-pack-reveal.ts, {len(dm)} DM-only in art-pack-dm.ts')

def make_icons(master: Path):
    """App icons from the 1024 master (maskable art keeps the key art in the centre 80%)."""
    im = Image.open(master).convert('RGB'); out = REPO / 'public/icons'
    for name, size in [('icon-192.png', 192), ('icon-512.png', 512), ('maskable-512.png', 512), ('apple-touch-icon.png', 180)]:
        im.resize((size, size), Image.LANCZOS).save(out / name, optimize=True)
    print('icons: public/icons/ regenerated from app.icon')

def ingest(srcs):
    with tempfile.TemporaryDirectory() as tmp:
        roots = []
        for k, s in enumerate(srcs):
            d = Path(tmp) / f'p{k}'; d.mkdir()
            roots.append(unpack(Path(s), d))
        failed = 0
        for r in roots:
            m, errs, warns, total = check(r)
            print(f'check {r.name}: {len(m["assets"])} assets, {len(errs)} errors, {len(warns)} warnings')
            for e in errs: print('  ERROR', e)
            failed += len(errs)
        if failed: raise SystemExit('ingest: nothing copied, fix the errors above first')
        touched = set()
        for r in roots:
            m = json.loads((r / 'manifest.json').read_text())
            campaign = m['pack']['campaign']
            cdir = REPO / 'src/campaigns' / campaign
            if not cdir.is_dir(): raise SystemExit(f'unknown campaign {campaign!r}')
            art = cdir / 'art'; (art / 'dm').mkdir(parents=True, exist_ok=True); (art / 'source').mkdir(exist_ok=True)
            recf = art / 'packs.json'; rec = json.loads(recf.read_text()) if recf.exists() else {}
            for a in m['assets']:
                slot = a['slot']; ext = a['file'].rsplit('.', 1)[1]; vis = a['visibility']
                if slot == 'app.icon':
                    shutil.copyfile(r / a['file'], art / 'source' / f'{slot}.{ext}'); make_icons(art / 'source' / f'{slot}.{ext}')
                    path = None
                else:
                    path = f'dm/dm.{slot}.{ext}' if vis == 'dm' else f'{slot}.{ext}'
                    old = rec.get(slot)
                    if old and old.get('path') and old['path'] != path: (art / old['path']).unlink(missing_ok=True)
                    shutil.copyfile(r / a['file'], art / path)
                rec[slot] = {'path': path, 'pack': m['pack']['id'] + '@' + m['pack'].get('version', '?'), 'w': a['width'], 'h': a['height'],
                             'alt': a['alt'], 'vis': vis, 'z': a.get('z'), 'anchor': a.get('anchor'), 'anim': a.get('animation'),
                             'textBox': a.get('textBox'), 'frame': a.get('frame'), 'sha256': a['sha256']}
            recf.write_text(json.dumps(dict(sorted(rec.items())), indent=1, ensure_ascii=False) + '\n')
            print(f'ingest {r.name}: {len(m["assets"])} slots into src/campaigns/{campaign}/art/')
            touched.add(campaign)
        for c in sorted(touched): build(c)

if __name__ == '__main__':
    cmd, args = (sys.argv[1], sys.argv[2:]) if len(sys.argv) > 1 else ('', [])
    if cmd == 'check' and args:
        bad = 0
        with tempfile.TemporaryDirectory() as tmp:
            for k, s in enumerate(args):
                d = Path(tmp) / f'p{k}'; d.mkdir(); root = unpack(Path(s), d)
                m, errs, warns, total = check(root)
                print(f'== {root.name}: {len(m["assets"])} assets, {total/1e6:.2f} MB, {len(errs)} errors, {len(warns)} warnings')
                for e in errs: print('  ERROR', e)
                for w in warns: print('  warn ', w)
                bad += len(errs)
        sys.exit(1 if bad else 0)
    elif cmd == 'ingest' and args: ingest(args)
    elif cmd == 'build': build(args[0] if args else 'lost-lantern')
    else: raise SystemExit(__doc__)
