#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo " NETVERSE3D INFRASTRUCTURE VERIFICATION (Module 5 - M1)"
echo "============================================================"

echo "[1/6] Checking PostgreSQL schemas & payment tables..."
SCHEMAS=$(docker exec netverse-postgres psql -U netverse -d netverse3d -t -A -c "SELECT schema_name FROM information_schema.schemata WHERE schema_name IN ('business','payment','admin') ORDER BY schema_name;" | tr '\n' ',' | sed 's/,$//')
test "$SCHEMAS" = "admin,business,payment"
TABLES=$(docker exec netverse-postgres psql -U netverse -d netverse3d -t -A -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'payment' ORDER BY table_name;" | tr '\n' ',' | sed 's/,$//')
test "$TABLES" = "payment_orders,rental_entitlements,webhook_events"
echo "  PASS: schemas=$SCHEMAS | payment tables=$TABLES"

echo "[2/6] Checking Redis..."
PONG=$(docker exec netverse-redis redis-cli ping | tr -d '\r')
test "$PONG" = "PONG"
echo "  PASS: Redis PING=$PONG"

echo "[3/6] Checking Redpanda/Kafka topics..."
docker exec netverse-kafka rpk cluster health | grep -q "Healthy:.*true"
TOPICS=$(docker exec netverse-kafka rpk topic list --brokers redpanda:9092)
for t in payment.order.verified rental.entitlement.updated cafe.layout.published system.audit.logged; do
  echo "$TOPICS" | grep -q "$t"
done
echo "  PASS: Redpanda healthy & 4 topics verified"

echo "[4/6] Checking MinIO..."
curl -sf http://127.0.0.1:9000/minio/health/live >/dev/null
echo "  PASS: MinIO live"

echo "[5/6] Checking API Gateway /health & CORS..."
curl -sf http://127.0.0.1:8080/health | grep -q '"service":"api-gateway"'
CODE=$(curl -s -o /dev/null -w "%{http_code}" -X OPTIONS http://127.0.0.1:8080/api/payments/health)
test "$CODE" = "204"
echo "  PASS: API Gateway healthy & CORS preflight 204"

echo "[6/6] RAM Snapshot:"
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}" \
  netverse-postgres netverse-redis netverse-kafka netverse-minio netverse-gateway

echo "ALL INFRASTRUCTURE CHECKS PASSED!"
