"""Build the student dashboard's anonymous, day-level measures from the two supplied ZIPs."""
import csv
import gzip
import io
import json
import sys
from collections import Counter
from pathlib import Path
from zipfile import ZipFile


def member(archive, name):
    path, = [p for p in archive.namelist() if p.split('/')[-1] == name]
    return io.TextIOWrapper(archive.open(path), encoding='utf-8-sig', newline='')


def table(archive, name, key):
    with member(archive, name) as f:
        rows = list(csv.DictReader(f))
    result = {r[key]: r for r in rows}
    if len(result) != len(rows):
        raise ValueError(f'Duplicate {key}')
    return result


def prepare(logs, benchmark):
    users = table(logs, 'learning_users.csv', 'user_id')
    contents = table(logs, 'learning_contents.csv', 'content_id')
    with member(benchmark, 'benchmark_300.json') as f:
        questions = {q['id']: q for q in json.load(f)}
    # No question IDs in the logs. Use only evaluation criteria for the chart explanations.
    criteria = {}
    for topic, code in [('average', 'EDUBM-MA0604'), ('ratio', 'EDUBM-MA0601')]:
        rubric = questions[code]['rubric_items']
        criteria[topic] = {'id': code, 'question': questions[code]['input_text'],
                           'concepts': rubric['accuracy']['criteria']}
    events = ['course_start', 'video_start', 'progress_update', 'quiz_submit', 'course_complete']
    devices = ['Web', 'Android', 'iOS']
    issues = Counter()
    aliases, catalog, days, buckets = {}, {}, {}, {}
    seen = set()
    with member(logs, 'learning_logs_noisy.csv') as f:
        for row in csv.DictReader(f):
            if row['log_id'] in seen:
                raise ValueError('Duplicate log_id')
            seen.add(row['log_id'])
            uid, cid = row['user_id'], row['content_id']
            score = float(row['score']) if row['score'] else None
            progress = float(row['progress_status'])
            flags = [uid not in users, cid not in contents,
                     score is not None and not 0 <= score <= 100,
                     not 0 <= progress <= 100,
                     uid in users and row['event_time'] < users[uid]['join_date']]
            issues.update(i for i, bad in enumerate(flags) if bad)
            if any(flags):
                continue
            day = row['event_time'][:10]
            event = row['event_name']
            if (event == 'quiz_submit') != (score is not None):
                raise ValueError('Unexpected quiz score')
            key = (days.setdefault(day, len(days)), aliases.setdefault(uid, len(aliases)),
                   catalog.setdefault(cid, len(catalog)), devices.index(row['device_os']),
                   events.index(event))
            values = buckets.setdefault(key, [0, 0, 0])
            values[0] += 1
            values[1] = max(values[1], progress)
            values[2] += round((score or 0) * 10)
    return dict(days=list(days), devices=devices, events=events, criteria=criteria,
                contents=[[contents[c]['track_name'], contents[c]['difficulty'],
                           contents[c]['content_type']] for c in catalog],
                total=len(seen), issues=[issues[i] for i in range(5)],
                buckets=[[*key, *values] for key, values in sorted(buckets.items())])


if __name__ == '__main__':
    with ZipFile(sys.argv[1]) as logs, ZipFile(sys.argv[2]) as benchmark:
        data = prepare(logs, benchmark)
    path = Path(__file__).resolve().parents[1] / 'data' / 'learning-days.json.gz'
    payload = json.dumps(data, ensure_ascii=False, separators=(',', ':')).encode()
    path.write_bytes(gzip.compress(payload, mtime=0))
    print(path, path.stat().st_size, len(data['buckets']), sum(b[5] for b in data['buckets']))
