import csv
import io
import json
import os
import sqlite3
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "clinic_data.db")
ADMIN_PIN = "1234"
PORT = 8090


def now_str():
    return datetime.now().strftime("%Y-%m-%d %I:%M %p")


def short_time():
    return datetime.now().strftime("%I:%M %p")


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(force_reset=False):
    conn = get_conn()
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS doctors (
            branch_key TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            doctor TEXT NOT NULL,
            status TEXT NOT NULL,
            status_text TEXT NOT NULL,
            arrives_at TEXT NOT NULL,
            leaves_at TEXT NOT NULL,
            max_appointments INTEGER NOT NULL,
            current_token INTEGER NOT NULL,
            last_issued_token INTEGER NOT NULL,
            wait_mins INTEGER NOT NULL,
            notice TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token INTEGER NOT NULL,
            branch_key TEXT NOT NULL,
            patient_name TEXT NOT NULL,
            phone TEXT NOT NULL,
            visit_type TEXT NOT NULL,
            treatment TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            scheduled_time TEXT NOT NULL,
            state TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            actor TEXT NOT NULL,
            action TEXT NOT NULL,
            details TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """
    )

    if force_reset:
        cur.execute("DELETE FROM doctors")
        cur.execute("DELETE FROM appointments")
        cur.execute("DELETE FROM activity_logs")

    count = cur.execute("SELECT COUNT(*) FROM doctors").fetchone()[0]
    if count == 0:
        ts = short_time()
        cur.executemany(
            """
            INSERT INTO doctors (
                branch_key, name, doctor, status, status_text,
                arrives_at, leaves_at, max_appointments,
                current_token, last_issued_token, wait_mins, notice, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    "branch1",
                    "Priyadarshini Nagar Centre",
                    "Dr. Akash Chopra",
                    "open",
                    "Doctor Reached — In Clinic",
                    "5:30 PM",
                    "8:30 PM",
                    10,
                    4,
                    6,
                    15,
                    "Morning & evening OPD running on schedule. Bring prior MRI/X-Ray reports.",
                    ts,
                ),
                (
                    "branch2",
                    "Shailendra Nagar Neurorehab",
                    "Dr. Pooja Chopra Jain",
                    "open",
                    "Doctor Reached — In Clinic",
                    "5:00 PM",
                    "8:00 PM",
                    8,
                    2,
                    4,
                    10,
                    "Robotic hand & gait sessions active. Evening slot closes at 8:00 PM.",
                    ts,
                ),
                (
                    "branch3",
                    "Navkar Hospital (Brain & Spine OPD)",
                    "Dr. Rajesh Jain",
                    "late",
                    "Doctor Not Reached Yet",
                    "6:00 PM",
                    "8:00 PM",
                    6,
                    3,
                    5,
                    20,
                    "Doctor arriving shortly for evening Brain & Spine OPD.",
                    ts,
                ),
            ],
        )

        created = now_str()
        cur.executemany(
            """
            INSERT INTO appointments (
                token, branch_key, patient_name, phone, visit_type,
                treatment, notes, scheduled_time, state, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (3, "branch1", "Deepak Verma", "9826100010", "Clinic Visit", "General Physiotherapy", "", "5:40 PM", "done", created),
                (4, "branch1", "Kavita Sharma", "9826100000", "Clinic Visit", "Spine Rehab", "", "6:00 PM", "ongoing", created),
                (5, "branch1", "Ramesh Verma", "9826100001", "Clinic Visit", "Pain Relief", "", "6:15 PM", "next", created),
                (6, "branch1", "Sunita Sahu", "9826100002", "Phone Booking", "Neuro Rehab", "", "6:30 PM", "next", created),
                (1, "branch2", "Harish Tiwari", "9826100011", "Neuro Rehab", "Stroke Rehab", "", "5:15 PM", "done", created),
                (2, "branch2", "Prakash Patel", "9826100005", "Robotic Rehab", "Hand Robotics", "", "5:45 PM", "ongoing", created),
                (3, "branch2", "Anil Deshmukh", "9826100003", "Clinic Visit", "Balance Training", "", "6:05 PM", "next", created),
                (4, "branch2", "Meena Tiwari", "9826100004", "Clinic Visit", "Gait Training", "", "6:25 PM", "next", created),
                (4, "branch3", "Suresh Gupta", "9826100006", "Spine OPD", "Spine Consultation", "", "6:30 PM", "next", created),
                (5, "branch3", "Neha Agrawal", "9826100007", "Neuro OPD", "Neuro Consultation", "", "6:50 PM", "next", created),
            ],
        )

        cur.execute(
            "INSERT INTO activity_logs (actor, action, details, created_at) VALUES (?, ?, ?, ?)",
            ("System", "Database Initialized", "SQLite clinic database seeded with 3 doctors and 10 appointments.", created),
        )

    conn.commit()
    conn.close()


def log_event(conn, actor, action, details):
    conn.execute(
        "INSERT INTO activity_logs (actor, action, details, created_at) VALUES (?, ?, ?, ?)",
        (actor, action, details, now_str()),
    )


def fetch_full_state():
    conn = get_conn()
    docs = conn.execute("SELECT * FROM doctors").fetchall()
    appts = conn.execute("SELECT * FROM appointments ORDER BY branch_key, token, id").fetchall()
    logs = conn.execute("SELECT * FROM activity_logs ORDER BY id DESC LIMIT 30").fetchall()
    conn.close()

    state = {"bookings": [], "logs": []}
    for d in docs:
        state[d["branch_key"]] = {
            "name": d["name"],
            "doctor": d["doctor"],
            "status": d["status"],
            "statusText": d["status_text"],
            "arrivesAt": d["arrives_at"],
            "leavesAt": d["leaves_at"],
            "maxAppointments": d["max_appointments"],
            "currentToken": d["current_token"],
            "lastIssuedToken": d["last_issued_token"],
            "waitMins": d["wait_mins"],
            "notice": d["notice"],
            "updatedAt": d["updated_at"],
        }
    for a in appts:
        state["bookings"].append(
            {
                "id": a["id"],
                "token": a["token"],
                "branch": a["branch_key"],
                "name": a["patient_name"],
                "phone": a["phone"],
                "type": a["visit_type"],
                "treatment": a["treatment"],
                "notes": a["notes"],
                "time": a["scheduled_time"],
                "state": a["state"],
                "createdAt": a["created_at"],
            }
        )
    for lg in logs:
        state["logs"].append(
            {
                "id": lg["id"],
                "actor": lg["actor"],
                "action": lg["action"],
                "details": lg["details"],
                "createdAt": lg["created_at"],
            }
        )
    return state


class ClinicHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def send_json(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        length = int(self.headers.get("Content-Length", 0))
        if length == 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/state":
            self.send_json(200, fetch_full_state())
            return

        if parsed.path == "/api/export-csv":
            conn = get_conn()
            rows = conn.execute(
                """
                SELECT a.id, a.token, d.doctor, d.name AS centre, a.patient_name,
                       a.phone, a.visit_type, a.treatment, a.scheduled_time, a.state, a.created_at
                FROM appointments a
                LEFT JOIN doctors d ON a.branch_key = d.branch_key
                ORDER BY a.id DESC
                """
            ).fetchall()
            conn.close()

            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(["ID", "Token", "Doctor", "Centre", "Patient Name", "Phone", "Visit Type", "Treatment", "Scheduled Time", "Status", "Created At"])
            for r in rows:
                writer.writerow([r["id"], r["token"], r["doctor"], r["centre"], r["patient_name"], r["phone"], r["visit_type"], r["treatment"], r["scheduled_time"], r["state"], r["created_at"]])
            data = buf.getvalue().encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="navkar_appointments_record.csv"')
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        try:
            body = self.read_json()
        except Exception:
            self.send_json(400, {"error": "Invalid JSON"})
            return

        if parsed.path == "/api/admin/unlock":
            if str(body.get("pin", "")).strip() == ADMIN_PIN:
                self.send_json(200, {"ok": True})
            else:
                self.send_json(403, {"ok": False, "error": "Invalid PIN"})
            return

        if parsed.path == "/api/admin/doctor-status":
            branch = body.get("branch")
            status = body.get("status")
            status_text = body.get("statusText")
            wait_mins = body.get("waitMins")
            conn = get_conn()
            doc = conn.execute("SELECT * FROM doctors WHERE branch_key = ?", (branch,)).fetchone()
            if not doc:
                conn.close()
                self.send_json(404, {"error": "Doctor not found"})
                return
            wm = int(wait_mins) if wait_mins is not None else doc["wait_mins"]
            conn.execute(
                "UPDATE doctors SET status = ?, status_text = ?, wait_mins = ?, updated_at = ? WHERE branch_key = ?",
                (status, status_text, wm, short_time(), branch),
            )
            log_event(conn, "Admin", "Doctor Status Updated", f"{doc['doctor']}: {status_text}")
            conn.commit()
            conn.close()
            self.send_json(200, fetch_full_state())
            return

        if parsed.path == "/api/admin/doctor-schedule":
            branch = body.get("branch")
            arrives = str(body.get("arrivesAt", "")).strip()
            leaves = str(body.get("leavesAt", "")).strip()
            max_appts = body.get("maxAppointments")
            conn = get_conn()
            doc = conn.execute("SELECT * FROM doctors WHERE branch_key = ?", (branch,)).fetchone()
            if not doc:
                conn.close()
                self.send_json(404, {"error": "Doctor not found"})
                return
            new_arr = arrives or doc["arrives_at"]
            new_dep = leaves or doc["leaves_at"]
            new_max = int(max_appts) if max_appts and int(max_appts) > 0 else doc["max_appointments"]
            conn.execute(
                "UPDATE doctors SET arrives_at = ?, leaves_at = ?, max_appointments = ?, updated_at = ? WHERE branch_key = ?",
                (new_arr, new_dep, new_max, short_time(), branch),
            )
            log_event(conn, "Admin", "Schedule & Limit Saved", f"{doc['doctor']}: {new_arr} - {new_dep}, Max {new_max}")
            conn.commit()
            conn.close()
            self.send_json(200, fetch_full_state())
            return

        if parsed.path == "/api/admin/notice":
            branch = body.get("branch")
            notice = str(body.get("notice", "")).strip()
            if not notice:
                self.send_json(400, {"error": "Notice required"})
                return
            conn = get_conn()
            doc = conn.execute("SELECT * FROM doctors WHERE branch_key = ?", (branch,)).fetchone()
            if not doc:
                conn.close()
                self.send_json(404, {"error": "Doctor not found"})
                return
            conn.execute(
                "UPDATE doctors SET notice = ?, updated_at = ? WHERE branch_key = ?",
                (notice, short_time(), branch),
            )
            log_event(conn, "Admin", "Notice Broadcast", f"{doc['doctor']}: {notice}")
            conn.commit()
            conn.close()
            self.send_json(200, fetch_full_state())
            return

        if parsed.path == "/api/admin/advance-token":
            branch = body.get("branch")
            conn = get_conn()
            doc = conn.execute("SELECT * FROM doctors WHERE branch_key = ?", (branch,)).fetchone()
            if not doc:
                conn.close()
                self.send_json(404, {"error": "Doctor not found"})
                return
            ongoing = conn.execute(
                "SELECT * FROM appointments WHERE branch_key = ? AND state = 'ongoing' ORDER BY token LIMIT 1",
                (branch,),
            ).fetchone()
            if ongoing:
                conn.execute("UPDATE appointments SET state = 'done' WHERE id = ?", (ongoing["id"],))
            nxt = conn.execute(
                "SELECT * FROM appointments WHERE branch_key = ? AND state = 'next' ORDER BY token LIMIT 1",
                (branch,),
            ).fetchone()
            if nxt:
                conn.execute("UPDATE appointments SET state = 'ongoing' WHERE id = ?", (nxt["id"],))
                conn.execute(
                    "UPDATE doctors SET current_token = ?, updated_at = ? WHERE branch_key = ?",
                    (nxt["token"], short_time(), branch),
                )
                log_event(conn, "Admin", "Queue Advanced", f"{doc['doctor']}: Token #{nxt['token']} ({nxt['patient_name']}) is now Ongoing")
            else:
                conn.execute("UPDATE doctors SET updated_at = ? WHERE branch_key = ?", (short_time(), branch))
                log_event(conn, "Admin", "Queue Completed", f"{doc['doctor']}: Current patient marked Done")
            conn.commit()
            conn.close()
            self.send_json(200, fetch_full_state())
            return

        if parsed.path == "/api/bookings":
            branch = body.get("branch")
            name = str(body.get("name", "")).strip()
            phone = str(body.get("phone", "")).strip()
            visit_type = str(body.get("type", "Clinic Visit")).strip()
            treatment = str(body.get("treatment", "")).strip()
            notes = str(body.get("notes", "")).strip()
            sched_time = str(body.get("time", "Upcoming")).strip() or "Upcoming"
            is_admin = bool(body.get("adminOverride", False))

            if not name or not phone:
                self.send_json(400, {"error": "Name and phone are required"})
                return

            conn = get_conn()
            doc = conn.execute("SELECT * FROM doctors WHERE branch_key = ?", (branch,)).fetchone()
            if not doc:
                conn.close()
                self.send_json(404, {"error": "Doctor not found"})
                return

            booked_count = conn.execute(
                "SELECT COUNT(*) FROM appointments WHERE branch_key = ?", (branch,)
            ).fetchone()[0]

            if not is_admin:
                if doc["status"] == "closed":
                    conn.close()
                    self.send_json(409, {"error": "DOCTOR_CLOSED", "state": fetch_full_state()})
                    return
                if booked_count >= doc["max_appointments"]:
                    conn.close()
                    self.send_json(409, {"error": "SESSION_FULL", "state": fetch_full_state()})
                    return

            new_token = doc["last_issued_token"] + 1
            conn.execute(
                "UPDATE doctors SET last_issued_token = ?, updated_at = ? WHERE branch_key = ?",
                (new_token, short_time(), branch),
            )
            conn.execute(
                """
                INSERT INTO appointments (
                    token, branch_key, patient_name, phone, visit_type,
                    treatment, notes, scheduled_time, state, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'next', ?)
                """,
                (new_token, branch, name, phone, visit_type, treatment, notes, sched_time, now_str()),
            )
            actor = "Admin" if is_admin else "Patient Web"
            log_event(conn, actor, "New Appointment", f"Token #{new_token} — {name} ({visit_type}) with {doc['doctor']}")
            conn.commit()
            conn.close()
            self.send_json(201, {"token": new_token, "state": fetch_full_state()})
            return

        if parsed.path == "/api/admin/reset":
            init_db(force_reset=True)
            self.send_json(200, fetch_full_state())
            return

        self.send_json(404, {"error": "Not found"})

    def do_PATCH(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/bookings/"):
            appt_id = parsed.path.split("/")[-1]
            body = self.read_json()
            new_state = body.get("state")
            if new_state not in ("ongoing", "next", "done"):
                self.send_json(400, {"error": "Invalid state"})
                return
            conn = get_conn()
            appt = conn.execute("SELECT * FROM appointments WHERE id = ?", (appt_id,)).fetchone()
            if not appt:
                conn.close()
                self.send_json(404, {"error": "Appointment not found"})
                return
            conn.execute("UPDATE appointments SET state = ? WHERE id = ?", (new_state, appt_id))
            if new_state == "ongoing":
                conn.execute(
                    "UPDATE doctors SET current_token = ?, updated_at = ? WHERE branch_key = ?",
                    (appt["token"], short_time(), appt["branch_key"]),
                )
            log_event(conn, "Admin", "Appointment Updated", f"Token #{appt['token']} ({appt['patient_name']}) -> {new_state}")
            conn.commit()
            conn.close()
            self.send_json(200, fetch_full_state())
            return
        self.send_json(404, {"error": "Not found"})

    def do_DELETE(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/bookings/"):
            appt_id = parsed.path.split("/")[-1]
            conn = get_conn()
            appt = conn.execute("SELECT * FROM appointments WHERE id = ?", (appt_id,)).fetchone()
            if appt:
                conn.execute("DELETE FROM appointments WHERE id = ?", (appt_id,))
                log_event(conn, "Admin", "Appointment Removed", f"Removed Token #{appt['token']} ({appt['patient_name']})")
                conn.commit()
            conn.close()
            self.send_json(200, fetch_full_state())
            return
        self.send_json(404, {"error": "Not found"})


if __name__ == "__main__":
    init_db(force_reset=False)
    print(f"Navkar Clinic Backend + SQLite running at http://localhost:{PORT}")
    ThreadingHTTPServer(("0.0.0.0", PORT), ClinicHandler).serve_forever()
