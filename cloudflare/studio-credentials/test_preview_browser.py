"""Fresh Chromium browser test for isolated C2PA controls; no real media or sessions."""
from hashlib import sha256
import io
import json
import re
import tempfile
from pathlib import Path
from threading import Thread
import unittest
import wave

import c2pa
from playwright.sync_api import expect, sync_playwright

from isolated_preview import create_preview


class ChromiumPreviewTests(unittest.TestCase):
    def test_real_controls_deliver_signed_wav_and_private_proof(self):
        with tempfile.TemporaryDirectory(prefix="b6l-c2pa-browser-") as scratch:
            workspace = Path(scratch) / "preview"
            with create_preview(workspace=workspace) as server:
                service = Thread(target=server.serve_forever, daemon=True)
                service.start()
                try:
                    self.run_browser(server.server_port, workspace)
                finally:
                    server.shutdown()
                    service.join(5)

    def run_browser(self, port, workspace):
        origin = f"http://127.0.0.1:{port}"
        outside = []
        page_errors = []
        downloaded = []
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            ctx = browser.new_context(accept_downloads=True)
            try:
                def allow_loopback(route):
                    if route.request.url.startswith(origin + "/"):
                        route.continue_()
                    else:
                        outside.append(route.request.url)
                        route.abort()
                ctx.route("**/*", allow_loopback)
                page = ctx.new_page()
                page.on("pageerror", lambda error: page_errors.append(str(error)))
                for url, route, expected, frames, name in (
                    ("/mesa-gravacao", "recording", 0, 24000, "Captacao-simulada-TESTE.wav"),
                    ("/mesa-stems", "stems-master", 1, 12000, "Master-derivado-TESTE.wav"),
                ):
                    with self.subTest(route=route):
                        self.assertEqual(page.goto(origin + url).status, 200)
                        expect(page.get_by_text("Certificado oficial pendente", exact=False).first).to_be_visible()
                        expect(page.locator("input[type=file], #metadata-include-wav-source")).to_have_count(0)
                        deny_name = re.compile(r"(?:limpar|remover|ocultar) (?:a )?proveni", re.I)
                        expect(page.get_by_role("button", name=deny_name)).to_have_count(0)
                        expect(page.get_by_role("checkbox", name=deny_name)).to_have_count(0)
                        expect(page.get_by_role("link", name=deny_name)).to_have_count(0)
                        if route == "recording":
                            page.locator("#label-open-export").click()
                            expect(page.locator("#label-export-dialog")).to_be_visible()
                            control = page.locator("#label-download-continue")
                        else:
                            control = page.locator("#downloadSelected")
                        expect(control).to_be_enabled()
                        control.click()
                        expect(page.get_by_text("Verificado com a âncora de teste", exact=False)).to_be_visible()
                        with page.expect_download() as job:
                            page.get_by_role("link", name="Transferir WAV de ensaio").click()
                        attachment = job.value
                        self.assertEqual(attachment.suggested_filename, name)
                        media = Path(attachment.path()).read_bytes()
                        with page.expect_response(re.compile(r"/preview/result/.+/report$")) as proof_request:
                            page.get_by_role("link", name="Ler prova privada 127").click()
                        proof_response = proof_request.value
                        self.assertEqual(proof_response.status, 200)
                        report_bytes = proof_response.body()
                        report = json.loads(report_bytes)
                        digest = sha256(media).hexdigest()
                        self.assertEqual(report["route"], route)
                        self.assertEqual(report["sha256"], digest)
                        self.assertEqual(report["official_certificate_status"], "pending-not-configured")
                        self.assertEqual(report["signing_certificate_scope"], "local-test-anchor-only")
                        self.assertEqual(report["catalogue"], {})
                        archive = workspace / "127" / f"X5344241F-{digest[:16]}.json"
                        self.assertEqual(archive.read_bytes(), report_bytes)
                        self.assertEqual(archive.stat().st_mode & 0o777, 0o600)
                        with wave.open(io.BytesIO(media)) as reader:
                            self.assertEqual((reader.getnchannels(), reader.getsampwidth(),
                                              reader.getframerate(), reader.getnframes()),
                                             (2, 3, 48000, frames))
                            self.assertFalse(any(reader.readframes(frames)))
                        config = {"trust": {"user_anchors": report["public_test_root_pem"]},
                                  "verify": {"verify_trust": True}}
                        with c2pa.Context.from_dict(config) as c2_context:
                            with c2pa.Reader("audio/wav", io.BytesIO(media), context=c2_context) as reader:
                                self.assertTrue(reader.is_embedded())
                                state = str(reader.get_validation_state()).split(".")[-1].lower()
                                self.assertEqual(state, "trusted")
                                store = json.loads(reader.json())
                                self.assertEqual(store["active_manifest"], report["active_manifest"])
                                active = store["manifests"][store["active_manifest"]]
                        with c2pa.Reader("audio/wav", io.BytesIO(media)) as normal_reader:
                            self.assertNotEqual(str(normal_reader.get_validation_state()).split(".")[-1].lower(),
                                                "trusted")
                        fields = next(a["data"] for a in active["assertions"]
                                      if a["label"] == "org.studiosb6l.production")
                        self.assertEqual((fields["artist"], fields["label"]), ("BANDA 6 LATINOS", "STUDIOS B6L"))
                        self.assertEqual(len(active.get("ingredients", [])), expected)
                        self.assertEqual(len(report["ingredients"]), expected)
                        if expected:
                            prior = report["ingredients"][0]["preserved_manifest"]
                            self.assertIn(prior, store["manifests"])
                            self.assertEqual(active["ingredients"][0]["active_manifest"], prior)
                        self.assertEqual(len(store["manifests"]), expected + 1)
                        downloaded.append(digest)
                        print(f"{route}: clicked; {name}; SHA-256={digest}; "
                              f"C2PA={state} (test anchor); ingredients={expected}; private 127 matched")
            finally:
                ctx.close()
                browser.close()
        self.assertEqual(outside, [], "The isolated test must not make external requests")
        self.assertEqual(page_errors, [])
        self.assertEqual(len(set(downloaded)), 2)
        self.assertEqual(len(list((workspace / "127").glob("X5344241F-*.json"))), 2)


if __name__ == "__main__":
    unittest.main()
