#!/usr/bin/env bash
ps -o pid,stat,etime,wchan:30,cmd -C node
echo "--- database activity"
sudo -u postgres psql -Atc "select pid, usename, datname, state, wait_event_type, wait_event, left(query, 160) from pg_stat_activity where datname = 'researchbag';"
echo "--- tables"
sudo -u postgres psql -d researchbag -Atc "select table_name from information_schema.tables where table_schema='public' order by 1;"
pid="$(pgrep -f 'dist/server.js' | head -1)"
echo "--- process $pid"
if [ -n "$pid" ]; then
  ls -l "/proc/$pid/fd"
  grep -E 'State|Threads' "/proc/$pid/status"
fi
echo "--- service log"
journalctl -u researchbag-api --no-pager -n 40
echo "--- health"
curl -sS -m 5 http://127.0.0.1:4000/health || true
echo
curl -sS -m 5 -o /dev/null -w 'nginx health %{http_code}\n' http://127.0.0.1/health || true
curl -sS -m 10 -o /dev/null -w 'nginx api %{http_code}\n' 'http://127.0.0.1/api/v1/research?limit=1' || true
systemctl is-active researchbag-api nginx redis-server postgresql
redis-cli ping
ls -la /etc/nginx/sites-enabled
