#!/bin/bash

IP=$(ipconfig getifaddr en0)
if [ -z "$IP" ]; then
  IP=$(ipconfig getifaddr en1)
fi

cd "$(dirname "$0")"

find_available_port() {
  PORT=8080
  while lsof -i :$PORT >/dev/null 2>&1; do
    ((PORT++))
  done
  echo $PORT
}

PORT=$(find_available_port)

php -S "$IP:$PORT" &

PHP_PID=$!

sleep 1

open "http://$IP:$PORT"
wait $PHP_PID
