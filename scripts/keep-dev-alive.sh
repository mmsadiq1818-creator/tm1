#!/bin/bash
# Keep Next.js dev server alive — restarts if it dies
cd /home/z/my-project
while true; do
  if ! pgrep -f "next-server" > /dev/null 2>&1; then
    echo "[$(date)] next-server not running, starting..." >> /tmp/keep-alive.log
    /home/z/my-project/node_modules/.bin/next dev -p 3000 >> /tmp/next-dev.log 2>&1 &
    NEXT_PID=$!
    echo "[$(date)] Started next dev, PID=$NEXT_PID" >> /tmp/keep-alive.log
    wait $NEXT_PID
    echo "[$(date)] next dev exited with code $?, restarting in 3s..." >> /tmp/keep-alive.log
    sleep 3
  else
    sleep 10
  fi
done
