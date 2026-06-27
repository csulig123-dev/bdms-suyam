#!/bin/bash

cd "$(dirname "$0")"


find_available_port() {
  PORT=8080
  while lsof -i :$PORT >/dev/null 2>&1; do
    ((PORT++))
  done
  echo $PORT
}

PORT=$(find_available_port)


php -S "localhost:$PORT" &


PHP_PID=$!


sleep 1


open "http://localhost:$PORT"


wait $PHP_PID
