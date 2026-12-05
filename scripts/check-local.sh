#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
javac -d "$tmp" backend/src/main/java/com/edusphere/domain/Rules.java backend/src/main/java/com/edusphere/domain/OperationsRules.java backend/src/main/java/com/edusphere/domain/CompletionRules.java backend/src/main/java/com/edusphere/domain/ImportRules.java backend/src/main/java/com/edusphere/domain/ReleaseRules.java backend/src/main/java/com/edusphere/domain/TokenRules.java backend/src/main/java/com/edusphere/domain/ReportPdf.java tests/TokenChecks.java tests/ReportChecks.java tests/ReleaseChecks.java tests/CompletionChecks.java tests/DomainChecks.java tests/OperationsChecks.java tests/ParseJava.java
java -cp "$tmp" DomainChecks
java -cp "$tmp" OperationsChecks
java -cp "$tmp" CompletionChecks
java -cp "$tmp" ReleaseChecks
java -cp "$tmp" TokenChecks
java -Djava.awt.headless=true -cp "$tmp" ReportChecks "${REPORT_FIXTURE:-$tmp/sample.pdf}"
java -cp "$tmp" ParseJava backend/src
tsc --strict --target ES2022 --module commonjs --lib ES2022,DOM --rootDir . --outDir "$tmp/client" packages/shared/api.ts packages/shared/view.ts packages/shared/logout.ts apps/mobile/mobileModules.ts
EDU_MOBILE_JS="$tmp/client/apps/mobile/mobileModules.js" EDU_CLIENT_JS="$tmp/client/packages/shared/api.js" node --test tests/client.cjs
python3 tests/static_checks.py
