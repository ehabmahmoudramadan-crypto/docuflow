#!/usr/bin/env python3
"""Proof of tenant isolation on the live DocuFlow backend.

Signs in as two accounts that belong to different workspaces, and checks with
the public (publishable) key that neither can read the other's rows, and that
an anonymous caller can read nothing at all.
"""
import json
import sys
import urllib.error
import urllib.request

BASE = "https://upwroomfdghoipaegyrz.supabase.co"
KEY = "sb_publishable_mPOEaDiEZj2G-uSS-hmDjw_oP5KoA0t"

ACCOUNTS = [
    ("demo@docuflow.app", "DocuFlow-Demo-2026", "Nile Form Co."),
    ("other@docuflow.app", "DocuFlow-Other-2026", "Other Office Ltd"),
]


def req(path, method="GET", body=None, token=None, extra=None):
    url = f"{BASE}{path}"
    data = json.dumps(body).encode() if body is not None else None
    headers = {"apikey": KEY, "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if extra:
        headers.update(extra)
    r = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=25) as resp:
            raw = resp.read().decode()
            return resp.status, (json.loads(raw) if raw.strip() else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:400]


def sign_in(email, password):
    status, body = req(
        "/auth/v1/token?grant_type=password",
        method="POST",
        body={"email": email, "password": password},
    )
    if status != 200:
        raise SystemExit(f"sign-in failed for {email}: {status} {body}")
    return body["access_token"], body["user"]["id"]


def main():
    results = []
    tokens = {}
    for email, password, workspace in ACCOUNTS:
        token, uid = sign_in(email, password)
        tokens[email] = (token, uid, workspace)
        status, docs = req("/rest/v1/df_documents?select=number,tenant_id", token=token)
        numbers = [d["number"] for d in docs] if isinstance(docs, list) else docs
        results.append({"account": email, "workspace": workspace, "status": status, "documents_visible": numbers})

    demo = results[0]["documents_visible"]
    other = results[1]["documents_visible"]

    checks = []
    checks.append(("demo sees only its own documents", all(n.startswith(("QT-2026-0", "INV-2026-0", "PO-2026-0", "PR-2026-0", "CT-2026-0", "DN-2026-0", "RP-2026-0", "PC-2026-0")) for n in demo) and "QT-2026-9001" not in demo))
    checks.append(("other workspace sees only its own document", other == ["QT-2026-9001"]))

    # Direct fetch of the other tenant's row by id must come back empty.
    demo_token = tokens["demo@docuflow.app"][0]
    status, body = req("/rest/v1/df_documents?select=number&number=eq.QT-2026-9001", token=demo_token)
    checks.append(("demo cannot fetch the other tenant's row by filter", isinstance(body, list) and body == []))

    status, body = req("/rest/v1/df_tenants?select=name", token=demo_token)
    checks.append(("demo sees exactly one tenant", isinstance(body, list) and len(body) == 1))

    # Anonymous callers get nothing.
    status, body = req("/rest/v1/df_documents?select=number")
    anon_blocked = status in (401, 403) or body == []
    checks.append(("anonymous caller reads no documents", anon_blocked))

    # The customer portal function returns one document by token, and nothing for a bad token.
    status, body = req("/rest/v1/rpc/df_portal_get", method="POST", body={"p_token": "tok-qt-0148"})
    ok_portal = status == 200 and isinstance(body, dict) and body.get("document", {}).get("number") == "QT-2026-0148"
    checks.append(("portal returns the document for a valid token", ok_portal))
    status, body = req("/rest/v1/rpc/df_portal_get", method="POST", body={"p_token": "not-a-token"})
    checks.append(("portal returns nothing for an unknown token", status == 200 and body is None))

    print(json.dumps({"results": results, "checks": [{"check": c, "ok": o} for c, o in checks]}, indent=2))
    if not all(o for _, o in checks):
        sys.exit(1)


if __name__ == "__main__":
    main()
