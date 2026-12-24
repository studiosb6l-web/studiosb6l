"""HTTP integration checks for the loopback-only C2PA test preview."""
import hashlib
from http.client import HTTPConnection
import json
import re
from threading import Thread
import unittest

from isolated_preview import create_preview


class PreviewTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_preview()
        cls.port = cls.server.server_port
        cls.worker = Thread(target=cls.server.serve_forever, daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.worker.join(5)

    def request(self, method, path, headers=None, body=None):
        with_connection = HTTPConnection("127.0.0.1", self.port, timeout=10)
        try:
            with_connection.request(method, path, headers=headers or {}, body=body)
            response = with_connection.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            with_connection.close()

    def browser_controls(self, view="/mesa-gravacao", route="recording", control="label-download-continue"):
        status, headers, raw = self.request("GET", view)
        self.assertEqual(status, 200)
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertNotIn(b'type="file"', raw)
        self.assertNotIn(b'<script type="module" src="./label-pilot.mjs"', raw)
        self.assertNotIn(b'<script src="delivery.js"', raw)
        self.assertIn(b"Certificado oficial pendente", raw)
        self.assertRegex(raw, rb'<button[^>]*id="' + control.encode() +
                         rb'"[^>]*data-route="' + route.encode() + rb'"[^>]*>')
        self.assertNotRegex(raw, rb'(?:limpar|remover|ocultar) (?:a )?proveni')
        token = re.search(rb'name="b6l-preview-token" content="([^"]+)', raw)[1].decode()
        origin = f"http://127.0.0.1:{self.port}"
        status, _, script = self.request("GET", "/preview.js")
        self.assertEqual(status, 200)
        self.assertIn(b"method: 'POST'", script)
        return {"Origin": origin, "X-Preview-Token": token}

    def test_browser_control_requests_to_independently_verified_wav(self):
        for view, route, control, n in (
            ("/mesa-gravacao", "recording", "label-download-continue", 0),
            ("/mesa-stems", "stems-master", "downloadSelected", 1),
        ):
            with self.subTest(route=route):
                headers = self.browser_controls(view, route, control)
                status, _, raw = self.request("POST", "/preview/sign/" + route, headers)
                self.assertEqual(status, 201)
                result = json.loads(raw)
                self.assertEqual(result["ingredient_count"], n)
                self.assertEqual(result["trust"], "test-only")
                code, fields, wav = self.request("GET", result["wav"])
                self.assertEqual(code, 200)
                self.assertEqual(fields["Content-Type"], "audio/wav")
                code, _, raw_report = self.request("GET", result["report"])
                self.assertEqual(code, 200)
                report = json.loads(raw_report)
                self.assertEqual(report["route"], route)
                self.assertEqual(report["validation_state"], "trusted")
                self.assertEqual(report["rule"], "X5344241F")
                self.assertEqual(report["sha256"], result["sha256"])
                self.assertEqual(report["sha256"], hashlib.sha256(wav).hexdigest())
                self.assertEqual(report["catalogue"], {})
                self.assertEqual(report["official_certificate_status"], "pending-not-configured")
                self.assertEqual(report["signing_certificate_scope"], "local-test-anchor-only")
                self.assertIs(report["preview_only"], True)
                self.assertEqual(len(report["manifest_store"]["manifests"]), n + 1)

    def test_rejects_nonlocal_site_forged_token_and_input_file(self):
        headers = self.browser_controls()
        route = "/preview/sign/recording"
        for evil in ({"Host": "hostile.example"}, {"Origin": "https://hostile.example"},
                     {"X-Preview-Token": "fake"}):
            self.assertEqual(self.request("POST", route, {**headers, **evil})[0], 403)
        self.assertEqual(self.request("POST", route, headers, b"simulated upload")[0], 400)
        self.assertEqual(self.request("POST", "/preview/sign/unknown", headers)[0], 404)


if __name__ == "__main__":
    unittest.main()
