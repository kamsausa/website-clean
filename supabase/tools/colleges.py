import json, re
d = json.load(open('/home/claude/dl/unis.json'))
med = {r['name'].lower() for r in json.load(open('schools.json'))}
skip = re.compile(r'medic|osteopath|health science|pharmac|seminar|theolog|law school|school of law|nursing|laboratory|district|hospital|chiropract|podiatr|graduate school|graduate center|institute of art|bible|rabbinical|culinary|beauty|barber|massage|cosmetology|system office|administration$', re.I)
extra = {  # common short names people type
 'University of California, Los Angeles': ['UCLA'], 'University of California, Berkeley': ['UC Berkeley', 'Cal'],
 'University of California, Irvine': ['UCI', 'UC Irvine'], 'University of California, San Diego': ['UCSD', 'UC San Diego'],
 'University of California, Davis': ['UC Davis'], 'University of California, Santa Barbara': ['UCSB'],
 'University of California, Riverside': ['UCR', 'UC Riverside'], 'University of California, Santa Cruz': ['UCSC'],
 'University of Southern California': ['USC'], 'New York University': ['NYU'], 'University of Pennsylvania': ['UPenn', 'Penn'],
 'Massachusetts Institute of Technology': ['MIT'], 'State University of New York at Stony Brook': ['Stony Brook University', 'SBU'],
 'State University of New York at Binghamton': ['Binghamton University'], 'State University of New York at Buffalo': ['University at Buffalo', 'UB'],
 'University of Michigan - Ann Arbor': ['UMich', 'University of Michigan'], 'University of Illinois Urbana-Champaign': ['UIUC', 'University of Illinois'],
 'University of Illinois Chicago': ['UIC', 'University of Illinois at Chicago'], 'University of North Carolina at Chapel Hill': ['UNC', 'UNC Chapel Hill'],
 'The University of Texas at Austin': ['UT Austin', 'University of Texas at Austin'], 'Georgia Institute of Technology': ['Georgia Tech'], 'Johns Hopkins University': ['JHU', 'Hopkins'],
  'Hunter College CUNY': ['Hunter College'], 'CUNY Baruch College': ['Baruch College'],
 'Rutgers University': ['Rutgers New Brunswick', 'Rutgers'], 'University of Maryland, College Park': ['UMD'],
}
seen, rows = set(), []
for u in d:
    if u.get('alpha_two_code') != 'US': continue
    n = re.sub(r'\s+', ' ', u['name']).strip()
    if skip.search(n) or n.lower() in med or n.lower() in seen or not (2 <= len(n) <= 160): continue
    seen.add(n.lower())
    flat = re.sub(r'[^a-z]', '', n.lower())
    al = [s for s in {dm.split('.')[-2] for dm in u.get('domains', []) if dm.count('.') >= 1}
          if 2 <= len(s) <= 8 and s not in flat]
    al = list({a.lower(): a for a in reversed(extra.get(n, []) + al)}.values())[::-1]
    rows.append((n, al))
rows.append(('Washington University in St. Louis', ['WashU', 'WUSTL']))
missing = [k for k in extra if k.lower() not in seen]
print(len(rows), 'colleges; extra names not found:', missing)
rows.sort()
txt = '\n'.join(n + ('|' + ','.join(al) if al else '') for n, al in rows)
assert '$' not in txt and '|' not in ''.join(n for n, _ in rows)
open('colleges.txt', 'w').write(txt)
print(len(txt), 'bytes')
