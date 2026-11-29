"""Bounded, synthetic, loopback-only concurrent read/isolation gate after smoke.py."""
import concurrent.futures
import json
import math
import os
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

assert os.environ.get("EDU_DISPOSABLE_LOAD_TEST") == "1", "Disposable CI only"
API = "http://localhost:8080/api/v1"
OIDC = "http://localhost:8081/realms/edusphere/protocol/openid-connect/token"
WORKERS = 16
REQUESTS = 320
P95_LIMIT_MS = 5000

def token(name):
    data = urllib.parse.urlencode({"grant_type": "password", "client_id": "edusphere-smoke",
        "username": name, "password": "Demo-only-2026!"}).encode()
    with urllib.request.urlopen(OIDC, data, timeout=10) as response:
        return json.load(response)["access_token"]

def request(path, bearer):
    headers = {"Accept": "application/json"}
    if bearer:
        headers["Authorization"] = "Bearer " + bearer
    start = time.perf_counter()
    try:
        with urllib.request.urlopen(urllib.request.Request(API + path, headers=headers), timeout=12) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    elapsed = (time.perf_counter() - start) * 1000
    return status, raw, elapsed

def membership(bearer, name):
    status, raw, _ = request("/me/memberships", bearer)
    assert status == 200
    matches = [m for m in json.loads(raw) if m["name"] == name and m["role"] == "ADMIN"
        and m["status"] in ("ACTIVE", "TRIAL")]
    assert len(matches) == 1, "Expected exactly one active synthetic tenant"
    return str(uuid.UUID(matches[0]["id"]))

def directory(tenant, q=""):
    return "/t/" + tenant + "/directory/students?limit=10&q=" + urllib.parse.quote(q)

def validate(status, raw, expected, numbers):
    assert status == expected, "HTTP status mismatch: " + str(status) + "/" + str(expected)
    if expected == 200:
        rows = json.loads(raw)["rows"]
        assert {r["admission_no"] for r in rows} == numbers, "Tenant or search isolation mismatch"
        assert len(rows) == len(numbers), "Duplicate result"
        assert all(r["name"] == "Synthetic " + r["admission_no"] for r in rows), "Non-synthetic fixture"
    else:
        assert b"Synthetic D01" not in raw and b"Synthetic D02" not in raw and b"Synthetic B01" not in raw, "Forbidden response leaked data"

def main():
    a, b = token("admin-a"), token("admin-b")
    delta, beta = membership(a, "Test Delta"), membership(b, "Test Beta")
    assert delta != beta
    cases = [
        (directory(delta), a, 200, {"D01", "D02"}),
        (directory(beta), b, 200, {"B01"}),
        (directory(delta, "D01"), a, 200, {"D01"}),
        (directory(beta, "D01"), b, 200, set()),
        (directory(delta), b, 403, set()),
        (directory(beta), a, 403, set()),
        (directory(delta), None, 401, set()),
        (directory(delta, "B01"), a, 200, set()),
    ]
    # Confirm fixture scope before the concurrent phase.
    for path, bearer, expected, numbers in cases:
        status, raw, _ = request(path, bearer)
        validate(status, raw, expected, numbers)
    def run(index):
        path, bearer, expected, numbers = cases[index % len(cases)]
        status, raw, elapsed = request(path, bearer)
        validate(status, raw, expected, numbers)
        return elapsed
    failures, times = [], []
    start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=WORKERS) as executor:
        jobs = [executor.submit(run, i) for i in range(REQUESTS)]
        for index, future in enumerate(jobs):
            try:
                times.append(future.result())
            except Exception as error:
                failures.append({"case": index % len(cases), "type": type(error).__name__})
    duration = time.perf_counter() - start
    ordered = sorted(times)
    p95 = ordered[math.ceil(len(ordered) * .95) - 1] if ordered else None
    result = {"workload": "local synthetic directory reads and forbidden requests",
        "workers": WORKERS, "requests": REQUESTS, "passed": len(times), "failures": failures,
        "p95_ms": round(p95, 2) if p95 is not None else None,
        "p95_limit_ms": P95_LIMIT_MS, "seconds": round(duration, 2),
        "requests_per_second": round(REQUESTS / duration, 2)}
    pathlib.Path("load-gate.json").write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result), flush=True)
    assert not failures and len(times) == REQUESTS, "Concurrent isolation gate failed"
    assert p95 <= P95_LIMIT_MS, "Local p95 regression threshold exceeded"

if __name__ == "__main__":
    main()
