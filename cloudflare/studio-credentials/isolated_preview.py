"""Loopback-only C2PA export preview. Accepts no input media and has no production endpoint."""
import argparse
from hashlib import sha256
from hmac import compare_digest
from http.server import BaseHTTPRequestHandler, HTTPServer
import io
import json
from pathlib import Path
import re
from secrets import token_urlsafe
import wave

import c2pa
from fixture_smoke import ephemeral_test_signer, silence
from sign_audio import Ingredient, sign_export, save_private_report

HOME = """<!doctype html>
<html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ensaio isolado · C2PA · STUDIOS B6L</title>
<h1>Ensaio isolado de exportação C2PA</h1>
<p>Usa apenas silêncio sintético. Não recebe gravações de clientes, não grava do microfone e não distribui ficheiros.</p>
<p>Certificado oficial: pendente. Este ensaio usa uma âncora local de teste.</p>
<ul><li><a href="/mesa-stems">Mesa de Stems &amp; Master</a></li><li><a href="/mesa-gravacao">Mesa de Gravação</a></li></ul></html>
"""

STEM_CLIENT = "cloudflare/stems/client/"
LABEL_CLIENT = "cloudflare/studio-media/client/"
PAGES = {"/mesa-stems": (STEM_CLIENT + "index.html", "stems-master"),
         "/mesa-gravacao": (LABEL_CLIENT + "label.html", "recording")}
CSS = {"/main.css": STEM_CLIENT + "main.css", "/console.css": STEM_CLIENT + "console.css",
       "/label-pilot.css": LABEL_CLIENT + "label-pilot.css"}
NOTICE = '<p role="status"><strong>Ensaio isolado:</strong> silêncio sintético, sem ficheiros de clientes. Certificado oficial pendente; assinatura com âncora local de teste.</p>'
CONTROL = {"stems-master": "downloadSelected", "recording": "label-download-continue"}


def render_studio(template, route, token):
    """Reuse the actual branch template; disconnect live scripts and auth/DSP."""
    # Do not execute the existing studio scripts or allow private account requests.
    doc = re.sub(r"<script\b[^>]*>.*?</script>", "", template, flags=re.I | re.S)
    doc = re.sub(r"""<input\b[^>]*type=["']file["'][^>]*>""", "", doc, flags=re.I)
    doc = re.sub(r'<(input|select|textarea)\b(?![^>]*\bdisabled\b)([^>]*?)>',
                 r"<\1 disabled\2>", doc, flags=re.I)
    doc = re.sub(r"""(<a\b[^>]*?)\s+href=["'][^"']*["']""", r"\1", doc, flags=re.I)
    button_ids = {CONTROL[route], "label-open-export", "label-back"}

    def adapt_button(match):
        tag = match[0]
        id_match = re.search(r'\bid="([^"]+)"', tag)
        element_id = id_match[1] if id_match else ""
        if element_id not in button_ids:
            return re.sub(r"^<button(?![^>]*\bdisabled\b)", "<button disabled", tag)
        tag = re.sub(r"\s+disabled\b", "", tag)
        return tag.replace(">", f' data-route="{route}">') if element_id == CONTROL[route] else tag

    doc = re.sub(r"<button\b[^>]*>", adapt_button, doc, flags=re.I)
    output = (f'<p aria-live="polite" data-status-for="{route}"></p>'
              f'<div data-links-for="{route}"></div>')
    if route == "stems-master":
        doc = doc.replace('<main id="review">', '<main id="review" hidden>')
        doc = doc.replace('<main id="delivery" hidden>', '<main id="delivery">' + NOTICE)
        doc = doc.replace('<p id="selectionInfo" role="status"></p>',
                          '<p id="selectionInfo" role="status">Ensaio: um único WAV de master; sem stems.</p>' + output)
    else:
        doc = re.sub(r"<main>", "<main>" + NOTICE, doc, count=1)
        doc = doc.replace('<p role="status" id="label-export-status"></p>',
                          '<p role="status" id="label-export-status">WAV de captação simulada, sem ISRC.</p>' + output)
    if f'data-route="{route}"' not in doc or f'data-links-for="{route}"' not in doc:
        raise ValueError("The branch control changed; update the isolated adapter")
    init = (f'<meta name="b6l-preview-token" content="{token}">'
            '<script src="/preview.js" defer></script>')
    return re.sub(r"</html>", init + "</html>", doc, count=1, flags=re.I)

JS = """'use strict';
const token = document.querySelector('[name="b6l-preview-token"]').content;
const labelDialog = document.getElementById('label-export-dialog');
if (labelDialog) {
  document.getElementById('label-open-export').addEventListener('click', () => labelDialog.showModal());
  document.getElementById('label-back').addEventListener('click', () => labelDialog.close());
}
for (const button of document.querySelectorAll('button[data-route]')) {
  const route = button.dataset.route;
  const status = document.querySelector('[data-status-for="' + route + '"]');
  const links = document.querySelector('[data-links-for="' + route + '"]');
  button.addEventListener('click', async () => {
    button.disabled = true;
    links.replaceChildren();
    status.textContent = 'A gerar e verificar o WAV sintético…';
    try {
      const response = await fetch('/preview/sign/' + route, {
        method: 'POST', headers: {'X-Preview-Token': token}, credentials: 'omit',
        cache: 'no-store', redirect: 'error'
      });
      if (!response.ok) throw new Error('test failed');
      const proof = await response.json();
      status.textContent = 'Verificado com a âncora de teste: ' + proof.ingredient_count +
        ' ingrediente(s). SHA-256: ' + proof.sha256;
      for (const [label, url] of [['Transferir WAV de ensaio', proof.wav], ['Ler prova privada 127', proof.report]]) {
        const a = document.createElement('a');
        a.href = url; a.textContent = label;
        const p = document.createElement('p'); p.append(a); links.append(p);
      }
    } catch (error) {
      status.textContent = 'Sem exportação: a assinatura ou a verificação de teste falhou.';
    } finally { button.disabled = false; }
  });
}
"""

ROUTES = {"recording", "stems-master"}
FILENAMES = {"recording": "Captacao-simulada-TESTE.wav", "stems-master": "Master-derivado-TESTE.wav"}


def test_finalizer(context, signer, root, route):
    """Build allowed fixtures internally; accepts neither browser media nor metadata."""
    params = {"sdk": c2pa, "context": context, "signer": signer, "trust": "test-only"}
    capture, proof = sign_export(
        silence(24000), "Captação simulada — TESTE", "audio/wav",
        route="recording", capture_device_only=True, **params,
    )
    if route == "recording":
        final, frames = capture, 24000
    elif route == "stems-master":
        origin = sha256(capture).hexdigest()
        final, proof = sign_export(
            silence(12000), "Master derivado — TESTE", "audio/wav",
            route=route, operations=("trim", "export"),
            ingredients=(Ingredient(capture, "audio/wav", "parentOf"),), **params,
        )
        expected = proof["ingredients"][0]
        if expected["sha256"] != origin or sha256(capture).hexdigest() != origin:
            raise ValueError("Synthetic input SHA-256 mismatch")
        if not expected["preserved_manifest"]:
            raise ValueError("Synthetic source manifest missing")
        frames = 12000
    else:
        raise ValueError("Unknown preview control")
    with wave.open(io.BytesIO(final), "rb") as wav:
        actual = (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes())
        if actual != (2, 3, 48000, frames) or any(wav.readframes(frames)):
            raise ValueError("Unexpected synthetic WAV payload")
    if sha256(final).hexdigest() != proof["sha256"]:
        raise ValueError("Final proof does not match the delivered bytes")
    proof["public_test_root_pem"] = root.decode()
    proof["preview_only"] = True
    proof["official_certificate_status"] = "pending-not-configured"
    proof["signing_certificate_scope"] = "local-test-anchor-only"
    proof["purpose"] = "Silêncio sintético sem ISRC; simulação isolada do controlo " + route
    return final, proof


class PreviewHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        # Do not log test artifact capabilities, even on loopback.
        pass

    def _respond(self, status, content_type, payload, attachment=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; "
                         "frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        if attachment:
            self.send_header("Content-Disposition", f'attachment; filename="{attachment}"')
        self.end_headers()
        self.wfile.write(payload)

    def _text(self, status, message):
        self._respond(status, "text/plain; charset=utf-8", message.encode())

    def _allowed_host(self):
        return self.headers.get("Host") == f"127.0.0.1:{self.server.server_port}"

    def do_GET(self):
        if not self._allowed_host():
            return self._text(403, "Loopback preview only")
        if self.path == "/":
            return self._respond(200, "text/html; charset=utf-8", HOME.encode())
        if self.path in PAGES:
            relative, route = PAGES[self.path]
            template = self.server.read_source(relative)
            return self._respond(200, "text/html; charset=utf-8",
                                 render_studio(template, route, self.server.token).encode())
        if self.path in CSS:
            return self._respond(200, "text/css; charset=utf-8", self.server.read_source(CSS[self.path]).encode())
        if self.path == "/preview.js":
            return self._respond(200, "text/javascript; charset=utf-8", JS.encode())
        match = re.fullmatch(r"/preview/result/([A-Za-z0-9_-]{32})/(wav|report)", self.path)
        if not match or match[1] not in self.server.results:
            return self._text(404, "Not found")
        route, final, proof = self.server.results[match[1]]
        if match[2] == "wav":
            return self._respond(200, "audio/wav", final, FILENAMES[route])
        return self._respond(200, "application/json; charset=utf-8", proof)

    def do_POST(self):
        if not self._allowed_host():
            return self._text(403, "Loopback preview only")
        origin = self.headers.get("Origin")
        if origin != f"http://127.0.0.1:{self.server.server_port}":
            return self._text(403, "Local preview origin required")
        if not compare_digest(self.headers.get("X-Preview-Token", ""), self.server.token):
            return self._text(403, "Preview token required")
        if self.headers.get("Transfer-Encoding") or self.headers.get("Content-Length", "0") != "0":
            return self._text(400, "The preview does not accept uploads")
        route = self.path.removeprefix("/preview/sign/")
        if route not in ROUTES or self.path != "/preview/sign/" + route:
            return self._text(404, "Unknown preview control")
        try:
            final, proof = test_finalizer(self.server.context, self.server.signer, self.server.root, route)
            if self.server.folder_127:
                save_private_report(self.server.folder_127, proof)
        except Exception:
            return self._text(500, "Signature or test verification failed; no export delivered")
        token = token_urlsafe(24)
        if len(self.server.results) >= 8:
            del self.server.results[next(iter(self.server.results))]
        self.server.results[token] = (route, final, (json.dumps(proof, ensure_ascii=False, indent=2) + "\n").encode())
        access = "/preview/result/" + token
        preview = {"sha256": proof["sha256"], "ingredient_count": len(proof["ingredients"]),
                   "wav": access + "/wav", "report": access + "/report", "trust": "test-only"}
        self._respond(201, "application/json", json.dumps(preview).encode())


def create_preview(port=0, workspace=None, read_source=None):
    """The preview is never routable outside the local machine."""
    context, signer, root = ephemeral_test_signer()
    server = HTTPServer(("127.0.0.1", port), PreviewHandler)
    server.context, server.signer, server.root = context, signer, root
    server.token, server.results, server.folder_127 = token_urlsafe(32), {}, None
    if read_source is None:
        checkout = Path(__file__).resolve().parents[2]
        read_source = lambda path: (checkout / path).read_text(encoding="utf-8")
    server.read_source = read_source
    if workspace is not None:
        workspace.mkdir(mode=0o700, parents=False, exist_ok=False)
        server.folder_127 = workspace / "127"
        server.folder_127.mkdir(mode=0o700)
    return server


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--isolated-test", action="store_true", required=True)
    cli.add_argument("--port", default=0, type=int)
    cli.add_argument("--workspace", type=Path, help="Optional NEW private directory for automatic test reports in 127")
    args = cli.parse_args()
    with create_preview(args.port, args.workspace) as preview:
        print(f"http://127.0.0.1:{preview.server_port}", flush=True)
        preview.serve_forever()
