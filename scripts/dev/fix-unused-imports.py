#!/usr/bin/env python3
import sys,re,subprocess
out=subprocess.run(['bun','run','lint'],capture_output=True,text=True,cwd=sys.argv[1]).stdout
edits={}
for line in out.splitlines():
    m=re.match(r"(\S+?):(\d+):\d+: error .*(?:Identifier|Type) '(\w+)' is imported but never used",line)
    if m: edits.setdefault(m.group(1),[]).append((int(m.group(2)),m.group(3)))
for p,items in edits.items():
    path=sys.argv[1]+'/'+p
    L=open(path).read().split('\n')
    for ln,name in items:
        l=L[ln-1]
        if l is None: continue
        mm=re.match(r"import (type )?\{([^}]*)\} from ('[^']+');",l)
        if not mm:
            mm2=re.match(r"import (type )?(\w+) from '[^']+';",l)
            if mm2 and mm2.group(2)==name: L[ln-1]=None
            else: print('skip',p,ln,l)
            continue
        names=[n.strip() for n in mm.group(2).split(',') if n.strip() and re.sub(r'^type\s+','',n.strip()).split(' as ')[-1]!=name]
        L[ln-1]=('import '+(mm.group(1) or '')+'{ '+', '.join(names)+' } from '+mm.group(3)+';') if names else None
    open(path,'w').write('\n'.join(x for x in L if x is not None))
print('fixed',sum(len(v) for v in edits.values()))
