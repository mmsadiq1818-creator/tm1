#!/bin/bash
# Start Next.js dev server and keep it running
cd /home/z/my-project

# Kill any existing server
pkill -f "next dev" 2>/dev/null
sleep 2

# Start server in background with nohup
nohup npx next dev -p 3000 > /tmp/next-dev.log 2>&1 &
echo $! > /tmp/next-dev.pid

# Wait for it to be ready
for i in $(seq 1 20); do
  if curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/ 2>/dev/null | grep -q "200"; then
    echo "Server is ready at http://localhost:3000"
    exit 0
  fi
  sleep 1
done

echo "Server failed to start"
exit 1
