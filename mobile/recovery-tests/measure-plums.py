"""Local diagnostics, no telemetry or access to account data. Python 3.9+ and adb."""
import argparse
import json
import math
import re
import subprocess
import time
from pathlib import Path

PACKAGE = 'com.eliseo.app'


def adb(*args, **kwargs):
    return subprocess.check_output(['adb', *args], text=True, **kwargs)


def frames(output):
    rows = {}
    header = []
    for line in output.splitlines():
        fields = line.strip().rstrip(',').split(',')
        if fields[0] == 'Flags':
            header = fields
            continue
        if not header or len(header) != len(fields):
            continue
        try:
            row = dict(zip(header, map(int, fields)))
            start, end = row['IntendedVsync'], row['FrameCompleted']
            if row['Flags'] or not (0 < start < end < 2**63 - 1):
                continue
            deadline = row.get('FrameDeadline', 0)
            rows[start, end] = ((end-start)/1e6,
                                (end-deadline)/1e6 if start < deadline < 2**63-1 else None)
        except (ValueError, KeyError):
            pass
    return list(rows.values())


def stats(data):
    if not data:
        return None
    data = sorted(data)
    return {f'p{p}': round(data[math.ceil(len(data) * p / 100)-1], 3)
            for p in [50, 95, 99, 100]}


def summarize(batch):
    elapsed = [value for value, _ in batch]
    late = [v for _, v in batch if v is not None]
    return dict(sampled=len(batch), deadlines=len(late), elapsed_ms=stats(elapsed),
                overrun_ms=stats(late), above_100ms=sum(v > 100 for v in elapsed),
                late_percent=round(100*sum(v > 0 for v in late)/len(late), 2) if late else None)


def pss():
    output = adb('shell', 'dumpsys', 'meminfo', PACKAGE)
    match = re.search(r'TOTAL PSS:\s*(\d+)', output)
    return int(match.group(1)) if match else None


def trace(path, seconds):
    # Use an explicit FrameTimeline source. No screenshots, text or key logging.
    config = """
buffers { size_kb: 32768 fill_policy: RING_BUFFER }
data_sources { config { name: "android.surfaceflinger.frametimeline" } }
data_sources { config { name: "linux.ftrace"
  ftrace_config {
    ftrace_events: "sched/sched_switch"
    ftrace_events: "sched/sched_wakeup"
    atrace_categories: "view"
    atrace_categories: "gfx"
    atrace_categories: "wm"
    atrace_apps: "com.eliseo.app"
  }
} }
duration_ms: """ + str(seconds * 1000)
    remote = '/data/misc/perfetto-traces/plums-' + str(time.time_ns()) + '.perfetto-trace'
    adb('shell', 'perfetto', '--txt', '-c', '-', '-o', remote, input=config)
    adb('pull', remote, str(path))
    adb('shell', 'rm', remote)


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--self-test', action='store_true')
    args.add_argument('--rounds', type=int, default=30)
    args.add_argument('--trace', type=Path)
    args.add_argument('--seconds', type=int, default=12)
    options = args.parse_args()
    if options.self_test:
        header = 'Flags,IntendedVsync,FrameCompleted,FrameDeadline,'
        a = '0,1000000,9000000,11000000,'
        b = '0,2000000,142000000,12000000,'
        parsed = frames('\n'.join([header, a, a, b, '1,4,55,8', '0,0,0,0']))
        assert parsed == [(8.0, -2.0), (140.0, 130.0)]
        assert summarize(parsed)['late_percent'] == 50
        assert stats(list(range(1, 101)))['p95'] == 95
        assert summarize([(1, None)])['overrun_ms'] is None
        assert summarize([])['late_percent'] is None
        print('OK')
        return
    if options.rounds < 1 or not 1 <= options.seconds <= 60:
        args.error('Use pelo menos 1 rodada e entre 1 e 60 segundos.')
    if PACKAGE not in adb('shell', 'pm', 'path', PACKAGE):
        args.error('Plums ausente.')
    if options.trace:
        if options.trace.exists():
            args.error('Escolha um arquivo novo.')
        input('Enter para iniciar a captura. Repita o gesto durante a gravação. ')
        trace(options.trace, options.seconds)
        return
    samples, output = [], []
    for i in range(options.rounds):
        input(f'Rodada {i+1}. Prepare a tela e pressione Enter. ')
        before = pss()
        adb('shell', 'dumpsys', 'gfxinfo', PACKAGE, 'reset')
        input('Faça um gesto curto no app e pressione Enter. ')
        batch = frames(adb('shell', 'dumpsys', 'gfxinfo', PACKAGE, 'framestats'))
        if not batch:
            raise SystemExit('Amostra vazia. Verifique a janela e o aparelho.')
        samples.extend(batch)
        output.append(dict(**summarize(batch), pss_kb_before=before, pss_kb_after=pss()))
    print(json.dumps(dict(rounds=output, pooled=summarize(samples)), indent=2))


if __name__ == '__main__':
    main()
