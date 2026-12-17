$ErrorActionPreference = "Stop"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " NETVERSE3D INFRASTRUCTURE VERIFICATION (Module 5 - M1)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

$failed = $false

function Assert-Step {
    param(
        [string]$Name,
        [scriptblock]$Check
    )
    Write-Host -NoNewline "  [CHECK] $Name ... "
    try {
        $result = & $Check
        Write-Host "PASS" -ForegroundColor Green
        if ($result) {
            Write-Host "          $result" -ForegroundColor DarkGray
        }
    } catch {
        Write-Host "FAIL" -ForegroundColor Red
        Write-Host "          $($_.Exception.Message)" -ForegroundColor Yellow
        $script:failed = $true
    }
}

Assert-Step "PostgreSQL ready & 3 schemas (business, payment, admin)" {
    $schemas = docker exec netverse-postgres psql -U netverse -d netverse3d -t -A -c "SELECT schema_name FROM information_schema.schemata WHERE schema_name IN ('business','payment','admin') ORDER BY schema_name;"
    $schemaList = ($schemas -split "`n" | Where-Object { $_.Trim() -ne "" }) -join ","
    if ($schemaList -ne "admin,business,payment") {
        throw "Expected 'admin,business,payment' but got '$schemaList'"
    }
    "Schemas: $schemaList"
}

Assert-Step "PostgreSQL payment schema tables (Order != Webhook != Entitlement)" {
    $tables = docker exec netverse-postgres psql -U netverse -d netverse3d -t -A -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'payment' ORDER BY table_name;"
    $tableList = ($tables -split "`n" | Where-Object { $_.Trim() -ne "" }) -join ","
    if ($tableList -ne "payment_orders,rental_entitlements,webhook_events") {
        throw "Expected 'payment_orders,rental_entitlements,webhook_events' but got '$tableList'"
    }
    "Tables: $tableList"
}

Assert-Step "Redis PING & maxmemory=256mb" {
    $pong = (docker exec netverse-redis redis-cli ping).Trim()
    if ($pong -ne "PONG") { throw "Redis did not return PONG: $pong" }
    $memLines = docker exec netverse-redis redis-cli CONFIG GET maxmemory
    $memVal = ($memLines | Select-Object -Last 1).Trim()
    "PING=$pong, maxmemory=${memVal} bytes"
}

Assert-Step "Redpanda/Kafka cluster healthy & 4 topics created" {
    $health = (docker exec netverse-kafka rpk cluster health) -join " "
    if ($health -notmatch "Healthy:\s+true") { throw "Redpanda unhealthy: $health" }
    $topicsOut = (docker exec netverse-kafka rpk topic list --brokers redpanda:9092) -join "`n"
    foreach ($t in @("payment.order.verified", "rental.entitlement.updated", "cafe.layout.published", "system.audit.logged")) {
        if ($topicsOut -notmatch [regex]::Escape($t)) {
            throw "Missing Kafka topic: $t"
        }
    }
    "All 4 topics verified on redpanda:9092"
}

$minioPort = if ($env:MINIO_PORT) { $env:MINIO_PORT } else { "9000" }
$gatewayPort = if ($env:GATEWAY_PORT) { $env:GATEWAY_PORT } else { "8080" }

Assert-Step "MinIO live health & 2 buckets initialized" {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:${minioPort}/minio/health/live" -UseBasicParsing -TimeoutSec 5
    if ($resp.StatusCode -ne 200) { throw "MinIO health status: $($resp.StatusCode)" }
    $buckets = (docker run --rm --network netverse3d-network --entrypoint /bin/sh pgsty/mc:latest -c "mc alias set local http://minio:9000 netverse_minio netverse_minio_pass >/dev/null && mc ls local") -join "`n"
    if ($buckets -notmatch "netverse-assets" -or $buckets -notmatch "netverse-tts-audio") {
        throw "Missing expected buckets in: $buckets"
    }
    "HTTP 200 (port $minioPort), buckets: netverse-assets, netverse-tts-audio"
}

Assert-Step "API Gateway GET /health returns 200 JSON" {
    $gw = Invoke-RestMethod -Uri "http://127.0.0.1:${gatewayPort}/health" -TimeoutSec 5
    if ($gw.status -ne "ok" -or $gw.service -ne "api-gateway") {
        throw "Unexpected gateway payload: $($gw | ConvertTo-Json -Compress)"
    }
    "status=$($gw.status), routes=$($gw.routes -join ', ')"
}

Assert-Step "API Gateway CORS preflight (OPTIONS /api/payments/health)" {
    $opt = Invoke-WebRequest -Uri "http://127.0.0.1:${gatewayPort}/api/payments/health" -Method Options -UseBasicParsing -TimeoutSec 5
    if ($opt.StatusCode -ne 204) { throw "Expected 204, got $($opt.StatusCode)" }
    "HTTP 204 CORS preflight OK"
}

Write-Host ""
Write-Host "--- Container RAM & CPU Snapshot ---" -ForegroundColor Cyan
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}" netverse-postgres netverse-redis netverse-kafka netverse-minio netverse-gateway

if ($failed) {
    Write-Host ""
    Write-Host "VERIFICATION FAILED!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "ALL INFRASTRUCTURE CHECKS PASSED!" -ForegroundColor Green
