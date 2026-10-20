#!/usr/bin/env python3
import re, glob, os, sys, json
root=sys.argv[1]
files=[f for f in glob.glob(root+'/src/**/*.ts*', recursive=True) if '.test.' not in f]
cls={}  # name -> (file, deps)
for f in files:
    s=open(f).read()
    for m in re.finditer(r"export (?:abstract )?class (\w+)", s):
        name=m.group(1)
        seg=s[m.end():m.end()+3000]
        dm=re.search(r"(?:injectable|viewModelFactory)\(\s*(?:\w+\.Tag,\s*)?\(\)\s*=>\s*\[([^\]]*)\]", seg)
        if dm:
            deps=[d.strip() for d in dm.group(1).split(',') if d.strip()]
            cls[name]=(os.path.relpath(f,root), deps, len(s.split('\n')))
# who uses each class in new code (features/core/app/fern)
new=[f for f in files if re.search(r'/src/(features|core|app|fern)/', f)]
newsrc={f:open(f).read() for f in new}
legacy_roots=set()
for name in cls:
    if any(re.search(r'\b'+name+r'\b', t) for t in newsrc.values()): legacy_roots.add(name)
# closure from roots
order=[]; seen=set()
def visit(n):
    if n in seen or n not in cls: return
    seen.add(n)
    for d in cls[n][1]: visit(d)
    order.append(n)
for r in sorted(legacy_roots): visit(r)
total=0
print("bottom-up order (deps first). * = called by new code\n")
for n in order:
    f,deps,lines=cls[n]; total+=lines
    print(f"{'*' if n in legacy_roots else ' '} {n:40s} {lines:4d}  {f}\n      deps: {', '.join(d for d in deps if d in cls) or '-'}")
print('\nservices:',len(order),'lines(files):',total)
