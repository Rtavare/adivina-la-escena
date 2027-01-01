#!/usr/bin/env python3
"""Sube el relay a Cloudflare Workers usando la conexión registrada.

Uso: python3 relay/deploy.py
La credencial nunca se imprime: viaja como surrogate de Muse.
"""
import json
import sys
import urllib.request
import urllib.error
import uuid
from pathlib import Path

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_response_body

ACCOUNT_ID = "2284d3d1efba4925527ccb6c27474076"
SCRIPT_NAME = "adivina-la-escena-relay"
BASE = "https://api.cloudflare.com/client/v4"


def multipart(parts):
    boundary = "----muse" + uuid.uuid4().hex
    body = b""
    for name, filename, content_type, data in parts:
        body += f"--{boundary}\r\n".encode()
        disposition = f'form-data; name="{name}"'
        if filename:
            disposition += f'; filename="{filename}"'
        body += f"Content-Disposition: {disposition}\r\n".encode()
        body += f"Content-Type: {content_type}\r\n\r\n".encode()
        body += data + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    return boundary, body


def main():
    worker = (Path(__file__).parent / "worker.js").read_bytes()
    metadata = {
        "main_module": "worker.js",
        "compatibility_date": "2026-01-01",
        "bindings": [
            {"type": "durable_object_namespace", "name": "ROOMS", "class_name": "Room"}
        ],
        "migrations": {"new_tag": "v1", "steps": [{"new_sqlite_classes": ["Room"]}]},
    }
    boundary, body = multipart(
        [
            ("metadata", None, "application/json", json.dumps(metadata).encode()),
            ("worker.js", "worker.js", "application/javascript+module", worker),
        ]
    )
    url = f"{BASE}/accounts/{ACCOUNT_ID}/workers/scripts/{SCRIPT_NAME}"
    req = urllib.request.Request(url, data=body, method="PUT")
    req.add_header("Content-Type", f"multipart/form-data; boundary={boundary}")
    add_surrogate_to_request(req, "custom.cloudflare", allowed_hosts=("api.cloudflare.com",))
    try:
        with urllib.request.urlopen(req, timeout=90) as resp:
            print(read_response_body(resp).decode())
    except urllib.error.HTTPError as exc:
        print(read_response_body(exc).decode(), file=sys.stderr)
        raise SystemExit(exc.code)


if __name__ == "__main__":
    main()
