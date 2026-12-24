"""Offline policy tests. The mocked SDK does not substitute for conformance tests."""
from hashlib import sha256
import json
from types import SimpleNamespace
import unittest

from sign_audio import Ingredient, prepare_manifest, sign_export


class FakeError(Exception):
    pass


class FakeReader:
    def __init__(self, mime, source, *, context):
        self.payload = source.read()
        if self.payload == b"unsigned":
            raise FakeError("ManifestNotFound: no JUMBF data found")
        self.ctx = context

    def __enter__(self): return self
    def __exit__(self, *args): return False

    def get_validation_state(self):
        return "Invalid" if self.payload == b"broken" else (
            self.ctx.output_state if self.payload == b"signed" else "Trusted")

    def json(self):
        if self.payload != b"signed":
            return json.dumps({"active_manifest": "source", "manifests": {"source": {}}})
        ingredients = [{"active_manifest": "source"}] if self.ctx.has_source else [{}]
        return json.dumps({"active_manifest": "final", "manifests": {
            "final": {"ingredients": ingredients}, "source": {}
        }})


class FakeBuilder:
    def __init__(self, definition, *, context):
        self.ctx = context
        self.definition = json.loads(definition)
        self.received = []

    def __enter__(self): return self
    def __exit__(self, *args): return False

    def add_ingredient(self, definition, mime, source):
        self.received.append(source.read())

    def sign(self, signer, mime, source, dst):
        if not self.received:
            raise AssertionError("Expected a complete source supplied to SDK")
        dst.write(b"signed")


class PolicyTests(unittest.TestCase):
    def test_derivative_keeps_parent_and_components(self):
        s = Ingredient(b"original", "audio/wav", "parentOf", origin="known-ai-assisted")
        a = Ingredient(b"licensed", "audio/wav", "componentOf")
        m, ids = prepare_manifest("Draft", "audio/mpeg", route="stems-master", ingredients=(s, a),
                                  operations=("mix", "master", "export"), catalog={"ipi": "01336223379"})
        actions = m["assertions"][0]["data"]["actions"]
        self.assertEqual(["c2pa.opened", "c2pa.placed", "c2pa.edited"], [a["action"] for a in actions])
        self.assertEqual(["source-0"], actions[0]["parameters"]["ingredientIds"])
        self.assertEqual(["source-1"], actions[1]["parameters"]["ingredientIds"])
        self.assertEqual("known-ai-assisted", m["assertions"][1]["data"]["declared_input_origins"][0]["origin"])
        self.assertEqual({"ipi": "01336223379"}, ids)
        self.assertNotIn("01336223379", json.dumps(m))
        self.assertNotIn("432", json.dumps(m))

    def test_capture_is_not_available_for_imports_or_stems(self):
        s = Ingredient(b"original", "audio/wav", "parentOf")
        for route, ingredients in (("stems-master", ()), ("recording", (s,))):
            with self.assertRaises(ValueError):
                prepare_manifest("Draft", "audio/wav", route=route, capture_device_only=True,
                                 ingredients=ingredients)
        m, _ = prepare_manifest("Draft", "audio/wav", route="recording", capture_device_only=True)
        a = m["assertions"][0]["data"]["actions"][0]
        self.assertEqual("c2pa.created", a["action"])
        self.assertTrue(a["digitalSourceType"].endswith("/digitalCapture"))
        self.assertNotIn("human", json.dumps(m).lower())

    def test_proof_hashes_final_not_source_and_keeps_chain(self):
        final, report = self._sign()
        self.assertEqual(sha256(final).hexdigest(), report["sha256"])
        self.assertEqual("source", report["ingredients"][0]["preserved_manifest"])
        self.assertEqual({}, report["catalogue"])
        self.assertEqual("test-only", report["trust_scope"])

    def test_no_final_when_output_untrusted_or_ingredient_link_stripped(self):
        for state, has in (("Valid", True), ("Trusted", False)):
            with self.assertRaises(ValueError):
                self._sign(state, has)

    def test_rejects_bad_input_even_when_manifest_not_required(self):
        with self.assertRaises(ValueError):
            self._sign(payload=b"broken", required=False)

    def _sign(self, state="Trusted", has=True, payload=b"original", required=True):
        sdk = SimpleNamespace(Reader=FakeReader, Builder=FakeBuilder, C2paError=FakeError)
        return sign_export(b"new audio", "Draft", "audio/wav",
                           sdk=sdk, signer=object(),
                           context=SimpleNamespace(output_state=state, has_source=has),
                           route="stems-master", ingredients=(Ingredient(payload, "audio/wav",
                                                                         "parentOf", required),),
                           trust="test-only")


if __name__ == "__main__":
    unittest.main()
