#!/usr/bin/env bash
set -euo pipefail
: "${VERIFY_LES_PID:?Run doctor inside the verification run with its owned LES PID}"
: "${VERIFY_LES_BINARY:?Expected verification binary path is required}"
kill -0 "$VERIFY_LES_PID"
owner=$(lsof -nP -t -iTCP:9090 -sTCP:LISTEN | sort -u)
[[ "$owner" == "$VERIFY_LES_PID" ]] || { echo "Port 9090 owner mismatch: $owner" >&2; exit 1; }
printf 'Owned LES PID: %s\n' "$owner"
ps -p "$owner" -o command=
go version -m "$VERIFY_LES_BINARY"
curl -fsS --max-time 5 http://localhost:9090/health_check | \
  node -e 'let body="";process.stdin.on("data",x=>body+=x);process.stdin.on("end",()=>{const x=JSON.parse(body);if(x.result!==true||x.code!=="SUCCESS")process.exit(1);console.log(body)})'
