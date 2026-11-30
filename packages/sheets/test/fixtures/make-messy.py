"""
Builds messy-300.xlsx (a guest list as couples really keep them) and messy-300.expected.json (what an
importer must make of it), with openpyxl, independently of our TypeScript code. Deterministic.

    python3 -I packages/sheets/test/fixtures/make-messy.py
"""
import json
import os
import re

from openpyxl import Workbook

HERE = os.path.dirname(os.path.abspath(__file__))
FIRST = ['Anjali', 'Ravi', 'Lakshmi', 'Suresh', 'അനുപമ', 'Meena', 'Arjun', 'अनीता', 'Thomas', 'Fatima',
         'Gopal', 'Divya', 'Rahul', 'Sneha', 'Joseph', 'Kavya', 'Vikram', 'Priya', 'Mohan', 'Rekha']
LAST = ['Nair', 'Kumar', 'Iyer', 'Menon', 'Pillai', 'शर्मा', 'Varghese', 'Das', 'Rao', 'Khan',
        'Reddy', 'Joshi', 'Kurian', 'Bose', 'Patel']
SIDES = ['Bride', 'Groom', "bride's friends", "Bride's Friends "]


def e164(raw):
    """Our phone rule (normalizePhone, +91 default), written again in Python."""
    raw = raw.strip()
    if not raw:
        return None
    plus = raw.startswith('+') or raw.startswith('00')
    digits = re.sub(r'\D', '', raw)
    digits = re.sub(r'^00', '', digits)
    if plus:
        out = '+' + digits
    elif len(digits) == 10 and digits[0] in '6789':
        out = '+91' + digits
    elif len(digits) == 11 and digits.startswith('0'):
        out = '+91' + digits[1:]
    elif len(digits) == 12 and digits.startswith('91'):
        out = '+' + digits
    else:
        return None
    return out if re.fullmatch(r'\+[1-9]\d{7,14}', out) else None


def first_readable(raw):
    """A cell may hold two numbers ("98765 00010 / 91234 50010"): the first readable one counts."""
    for piece in re.split(r'[/,;|]|\bor\b', raw):
        found = e164(piece)
        if found:
            return found
    return None


def phone_cell(i):
    """The phone as written in the sheet (int, float or text) and as a reader returns it (text)."""
    n = f'98765{i + 1:05d}'
    kind = i % 10
    if kind == 0:
        return int(n), n
    if kind == 1:
        return float(n), n
    if kind == 2:
        return f'{n[:5]} {n[5:]}', f'{n[:5]} {n[5:]}'
    if kind == 3:
        return f'0{n[:5]}-{n[5:]}', f'0{n[:5]}-{n[5:]}'
    if kind == 4:
        return f'+91 {n[:5]} {n[5:]}', f'+91 {n[:5]} {n[5:]}'
    if kind == 5:
        return f'91 {n}', f'91 {n}'
    if kind == 6:
        v = f'+971 50 123 {i:04d}'
        return v, v
    if kind == 7:
        return '12345', '12345'
    if kind == 8:
        return None, ''
    v = f'{n[:5]} {n[5:]} / 91234 5{i:04d}'
    return v, v


PEOPLE = [(2, 2), ('3 people', 3), (None, 1), ('2+1', 2), (0, 1)]

wb = Workbook()
ws = wb.active
ws.title = 'Guest list'
ws.append(['Meera & Arjun — guest list'])
ws.merge_cells('A1:G1')
ws.append([])
ws.append(['Sl. No', 'Guest Name', 'Mobile No.', 'No. of guests', 'Side', 'Remarks', 'Email'])

expected = []
readable_sources = []
for i in range(300):
    first, last = FIRST[i % 20], LAST[(i // 20) % 15]
    name_cell = f'  {first}   {last} ' if i % 13 == 0 else f'{first} {last}'
    name = f'{first} {last}'
    if i >= 290:
        # The last ten repeat earlier guests' numbers, written another way.
        source = readable_sources[i - 290]
        phone_value = phone_raw = ('00' + source[1:]) if not source.startswith('+91') else source[3:8] + '-' + source[8:]
    else:
        phone_value, phone_raw = phone_cell(i)
    people_value, people = PEOPLE[i % 5]
    side = None if i % 7 == 6 else SIDES[i % 4]
    notes = 'Needs a ride' if i % 25 == 0 else None
    ws.append([i + 1, name_cell, phone_value, people_value, side, notes, f'guest{i + 1}@example.com'])
    normalised = first_readable(phone_raw) if phone_raw else None
    if normalised and i < 290 and normalised.startswith('+91'):
        readable_sources.append(normalised)
    expected.append({
        'name': name,
        'phone': phone_raw or None,
        'partySize': people,
        'group': side.strip() if side else None,
        'notes': notes,
        'normalised': normalised,
    })
    if (i + 1) % 50 == 0 and i < 299:
        ws.append([])
    if i in (119, 239):
        ws.append([None, None, '98765 99999', 1, 'Groom', 'No name written', None])

ws.append([None, 'Total', None, 600, None, None, None])
wb.save(os.path.join(HERE, 'messy-300.xlsx'))

seen_phones, adds, repeats, unreadable = set(), 0, 0, 0
for row in expected:
    if row['normalised']:
        if row['normalised'] in seen_phones:
            repeats += 1
            continue
        seen_phones.add(row['normalised'])
    elif row['phone']:
        unreadable += 1
    adds += 1

with open(os.path.join(HERE, 'messy-300.expected.json'), 'w', encoding='utf-8') as f:
    json.dump({
        'guests': expected,
        'counts': {'rows': len(expected), 'skippedRows': 3, 'inFileRepeats': repeats,
                   'unreadablePhones': unreadable, 'uniqueAdds': adds},
    }, f, ensure_ascii=False, indent=1)
print(json.dumps({'rows': len(expected), 'inFileRepeats': repeats, 'unreadable': unreadable, 'uniqueAdds': adds}))
