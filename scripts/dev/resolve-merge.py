#!/usr/bin/env python3
"""Usage: python3 scripts/dev/resolve-merge.py "$PWD" <conflicted files…>
Resolve merge conflicts in list-like files (import blocks, registries, `as const` lists): union both sides, drop
imports of deleted modules (and lines using their names), dedupe imports and simple list entries. Check the result
by hand (duplicated `return` / list items) and run the gates."""
import re, sys, os
root=sys.argv[1]
for rel in sys.argv[2:]:
    p=os.path.join(root, rel)
    s=open(p).read()
    s=re.sub(r"<<<<<<< [^\n]*\n(.*?)=======\n(.*?)>>>>>>> [^\n]*\n", lambda m: m.group(1)+m.group(2), s, flags=re.S)
    lines=s.split('\n')
    removed=set()
    out=[]; seen=set()
    for l in lines:
        m=re.match(r"import (?:type )?\{ ([\w, ]+) \} from '(@fern/[^']+)';", l)
        if m:
            mod=m.group(2)[5:]
            if not any(os.path.exists(os.path.join(root,'src',mod+e)) for e in ('.ts','.tsx','/index.ts')):
                removed.update(n.strip() for n in m.group(1).split(','))
                continue
            if l in seen: continue
            seen.add(l)
        out.append(l)
    res=[]; seen_entries={}
    for l in out:
        t=l.strip()
        if removed and not t.startswith('import') and re.fullmatch(r"(\[')?(\w+)(?:\.deps)?(',\s*\w+\])?,", t):
            name=re.fullmatch(r"(\[')?(\w+)(?:\.deps)?(',\s*\w+\])?,", t).group(2)
            if name in removed: continue
        res.append(l)
    # dedupe consecutive-region list entries like "        Foo," within component( ... )
    final=[]; block_seen=set()
    for l in res:
        t=l.strip()
        if re.fullmatch(r'\w+(\.deps)?,', t):
            key=(len(l)-len(l.lstrip()), t)
            if key in block_seen: continue
            block_seen.add(key)
        elif not t.startswith('//'):
            block_seen=set() if t.endswith('(') or t.endswith('[') else block_seen
        final.append(l)
    text='\n'.join(final)
    imported=set()
    for m in re.finditer(r"import (?:type )?\{ ([\w, ]+) \} from", text):
        imported.update(n.strip().split(' as ')[-1] for n in m.group(1).split(','))
    text='\n'.join(l for l in text.split('\n')
                   if not (re.fullmatch(r'\s*(\w+)\.deps,', l) and re.fullmatch(r'\s*(\w+)\.deps,', l).group(1) not in imported)
                   and not (re.fullmatch(r"\s*\['\w+', (\w+)\],", l) and re.fullmatch(r"\s*\['\w+', (\w+)\],", l).group(1) not in imported)
                   and not (re.fullmatch(r"\s+([A-Z]\w+),", l) and re.fullmatch(r"\s+([A-Z]\w+),", l).group(1) not in imported
                            and not re.search(r"\b(class|const|function) " + re.fullmatch(r"\s+([A-Z]\w+),", l).group(1) + r"\b", text)))
    open(p,'w').write(text)
    print('resolved', rel, 'removed names:', sorted(removed))

# Afterwards: drop names imported twice across import statements (two branches added the same import differently).
for rel in sys.argv[2:]:
    p = os.path.join(root, rel)
    s = open(p).read()
    seen = set()

    def fix(m):
        names = [n.strip() for n in m.group(2).split(',') if n.strip()]
        keep = []
        for n in names:
            key = re.sub(r'^type\s+', '', n).split(' as ')[-1]
            if key in seen:
                continue
            seen.add(key)
            keep.append(n)
        return f"import {m.group(1) or ''}{{ {', '.join(keep)} }} from '{m.group(3)}';\n" if keep else ''

    open(p, 'w').write(re.sub(r"import (type )?\{([^}]*)\} from '([^']+)';\n", fix, s))
