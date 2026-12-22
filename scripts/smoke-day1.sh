#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:7860}"

echo "1) Checking /api/health..."
HEALTH=$(curl -fsS "${BASE_URL}/api/health")
echo "   Response: ${HEALTH}"
echo "${HEALTH}" | grep -q '"status":"ok"'

echo "2) Testing signup (role forced to fan)..."
RAND_EMAIL="smoke_$(date +%s)@krikbuzz.live"
SIGNUP_RES=$(curl -fsS -X POST "${BASE_URL}/api/auth/signup" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${RAND_EMAIL}\",\"password\":\"Pass@1234\",\"name\":\"Smoke Fan\",\"role\":\"admin\"}")
FAN_TOKEN=$(node -e "const d=JSON.parse(process.argv[1]); if(d.user.role!=='fan') process.exit(1); console.log(d.token);" "${SIGNUP_RES}")
echo "   Fan signed up with role=fan"

echo "3) Testing fan 403 on POST /api/matches/demo/simulate..."
FAN_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -X POST "${BASE_URL}/api/matches/demo/simulate" \
  -H "Authorization: Bearer ${FAN_TOKEN}")
if [ "${FAN_STATUS}" != "403" ]; then
  echo "Expected 403 for fan on /simulate, got ${FAN_STATUS}"
  exit 1
fi
echo "   Fan correctly rejected with 403"

echo "4) Logging in as seeded admin..."
ADMIN_RES=$(curl -fsS -X POST "${BASE_URL}/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@krikbuzz.live","password":"Admin@123"}')
ADMIN_TOKEN=$(node -e "const d=JSON.parse(process.argv[1]); if(d.user.role!=='admin') process.exit(1); console.log(d.token);" "${ADMIN_RES}")

echo "5) Triggering admin 200 on POST /api/matches/demo/simulate..."
SIM_STATUS=$(curl -s -o /tmp/krikbuzz_sim.json -w "%{http_code}" -X POST "${BASE_URL}/api/matches/demo/simulate" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}")
if [ "${SIM_STATUS}" != "200" ]; then
  echo "Expected 200 for admin on /simulate, got ${SIM_STATUS}"
  cat /tmp/krikbuzz_sim.json
  exit 1
fi
echo "   Admin simulation succeeded (200)"

echo "6) Verifying GET /api/matches..."
curl -fsS "${BASE_URL}/api/matches" | grep -q '"id":"demo"'

echo "7) Verifying strictly increasing seq on /api/matches/demo/balls?since=0..."
BALLS_RES=$(curl -fsS "${BASE_URL}/api/matches/demo/balls?since=0")
node -e '
const data = JSON.parse(process.argv[1]);
if (!Array.isArray(data.balls) || data.balls.length === 0) {
  console.error("Expected at least 1 ball");
  process.exit(1);
}
for (let i = 1; i < data.balls.length; i++) {
  if (data.balls[i].seq <= data.balls[i - 1].seq) {
    console.error("seq not strictly increasing:", data.balls[i - 1].seq, data.balls[i].seq);
    process.exit(1);
  }
}
console.log("   Verified", data.balls.length, "balls with strictly increasing seq.");
' "${BALLS_RES}"

echo "Day 1 smoke test PASSED!"
