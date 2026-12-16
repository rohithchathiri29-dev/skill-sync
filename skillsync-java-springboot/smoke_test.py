"""End-to-end check against a running server. Usage: python smoke_test.py ADMIN_EMAIL ADMIN_PASSWORD [BASE_URL]
Creates a temporary summit and a throwaway student account (the student account remains)."""
import json, sys, time, urllib.request, urllib.error

email, password = sys.argv[1], sys.argv[2]
base = sys.argv[3] if len(sys.argv) > 3 else "http://localhost:8080"
failed = 0

def call(method, path, body=None, token=None):
    req = urllib.request.Request(base + path, method=method, data=json.dumps(body).encode() if body else None)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or "null")
    except urllib.error.HTTPError as e:
        return e.code, None

def check(name, ok):
    global failed
    failed += not ok
    print("PASS" if ok else "FAIL", name)

status, data = call("POST", "/api/auth/login", {"email": email, "password": password})
check("admin login", status == 200 and data["user"]["role"] == "ADMIN")
if failed:
    sys.exit(1)
admin = data["token"]
_, data = call("POST", "/api/auth/register", {"fullName": "Smoke Student", "email": f"smoke{int(time.time())}@test.io",
               "password": "SmokePass123", "organization": "Test College"})
student = data["token"]
check("no token is rejected", call("GET", "/api/admin/events")[0] == 401)
check("student is rejected", call("GET", "/api/admin/events", token=student)[0] == 403)

event = dict(title="Smoke Summit", type="SUMMIT", status="UPCOMING", theme="t", location="l", duration="1 Day",
             startDate="2027-03-01", endDate="2027-03-02", registrationDeadline="Feb 28", description="d")
status, data = call("POST", "/api/admin/events", event, admin)
check("create event", status == 200)
eid = data["id"]
try:
    check("edit event", call("PUT", f"/api/admin/events/{eid}", {**event, "title": "Smoke Summit 2"}, admin)[0] == 200)
    check("visible to students", any(e["title"] == "Smoke Summit 2" for e in call("GET", "/api/events")[1]))
    status, s = call("POST", f"/api/admin/events/{eid}/sessions", dict(title="s", speakerName="n", speakerRole="r",
                     description="d", dateLabel="d", timeLabel="t", venueHall="h", capacity="5"), admin)
    check("add session", status == 200)
    form = dict(fullName="Smoke Student", email="s@test.io", mobileNumber="9999999999",
                organizationName="C", departmentOrDesignation="CSE")
    check("student registers", call("POST", f"/api/events/{eid}/register", form, student)[0] == 200)
    check("student books session", call("POST", f"/api/summits/{eid}/sessions/{s['id']}/toggle", token=student)[0] == 200)
    _, regs = call("GET", f"/api/admin/events/{eid}/registrations", token=admin)
    check("admin sees registration", len(regs) == 1)
    check("remove registration", call("DELETE", f"/api/admin/registrations/{regs[0]['id']}", token=admin)[0] == 200)
    check("seat released", call("GET", f"/api/admin/events/{eid}/sessions", token=admin)[1][0]["bookedSeats"] == 0)
    check("delete session", call("DELETE", f"/api/admin/sessions/{s['id']}", token=admin)[0] == 200)
    call("PUT", f"/api/admin/events/{eid}", {**event, "status": "PAST"}, admin)
    check("PAST closes registration", call("POST", f"/api/events/{eid}/register", form, student)[0] == 400)
finally:
    check("delete event", call("DELETE", f"/api/admin/events/{eid}", token=admin)[0] == 200)
print("ALL PASSED" if not failed else f"{failed} FAILED")
