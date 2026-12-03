"""Reap the measured Node tool and preserve its OS maximum RSS even on SIGKILL."""
import json
import os
import sys
import time
from pathlib import Path

node, *args = sys.argv[1:]
where = Path(os.environ['PIXELBOLT_BENCH_OS_DIR'])
wrapper = os.getpid()
pid = os.fork()
if pid == 0:
    os.execv(node, [node, *args])
# Node's child owns the IPC channel. Only that child can keep it open.
channel = int(os.environ['NODE_CHANNEL_FD'])
os.close(channel)
owner = where / (str(wrapper) + '.pid')
tmp = owner.with_suffix('.tmp')
tmp.write_text(str(pid))
os.replace(tmp, owner)
_, status, usage = os.wait4(pid, 0)
peak_kib = usage.ru_maxrss / 1024 if sys.platform == 'darwin' else usage.ru_maxrss
record = {'wrapper': wrapper, 'pid': pid, 'parent': os.getppid(), 'peakKB': peak_kib,
          'endMs': time.time_ns() / 1e6, 'status': os.waitstatus_to_exitcode(status)}
(where / (str(wrapper) + '.wait.json')).write_text(json.dumps(record))
sys.exit(record['status'] if record['status'] >= 0 else 128 - record['status'])
