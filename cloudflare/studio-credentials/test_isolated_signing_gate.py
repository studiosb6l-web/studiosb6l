"""Shared gate regression tests: offline mocks only; no RFC3161 or provider claims."""
from dataclasses import replace
from hashlib import sha256
import unittest

from isolated_signing_gate import (
    AuthenticatedPrincipal, AuthorizedJob, GateDenied, ProviderResult,
    TEST_DESTINATION, Verdict, VerifiedFacts, run_isolated_signing_gate,
)


def digest(payload):
    return sha256(payload).hexdigest()


ROUTES = ("recording", "stems-master")
SIM_TIMESTAMP = b"SIMULATED RFC3161 token fixture, not a timestamp"
SAMPLE_SIGNATURE = b"simulated provider signature"
SIGNED_BYTES = b"synthetic signed WAV token fixture"


class MockFlow:
    def __init__(self, route):
        self.events = []
        self.writes = []
        self.principal = AuthenticatedPrincipal("authenticated-owner")
        self.job = AuthorizedJob("owner-job-1", self.principal.subject, route, "r" * 32,
                                 b"private rendered audio",
                                 (b"original signed source",) if route == "stems-master" else ())

    def load(self, principal, job_id):
        self.events.append("load")
        if principal == self.principal and job_id == self.job.job_id:
            return self.job
        return None

    def sign(self, req):
        self.events.append("provider")
        if req.binding.asset_sha256 != digest(self.job.encoded_input):
            raise AssertionError("Asset digest did not originate in the private job bytes")
        if req.binding.origin_sha256 != tuple(map(digest, self.job.original_inputs)):
            raise AssertionError("Ingredient digests did not originate in the private job bytes")
        return ProviderResult(req.binding, req.request_token, SIGNED_BYTES, SAMPLE_SIGNATURE, SIM_TIMESTAMP)

    def verify(self, req, result):
        self.events.append("verify")
        timestamp = Verdict.VERIFIED if result.rfc3161_token == SIM_TIMESTAMP else Verdict.MALFORMED
        return VerifiedFacts(req.binding, req.request_token, digest(result.signed_asset),
                             digest(result.signature), digest(result.rfc3161_token),
                             Verdict.VERIFIED, Verdict.VERIFIED, Verdict.VERIFIED, timestamp)

    def write(self, entry):
        self.events.append("write")
        self.writes.append(entry)

    def run(self, **overrides):
        calls = {"load_job": self.load, "provider": self.sign,
                 "verifier": self.verify, "write_verified": self.write}
        principal = overrides.pop("principal", self.principal)
        calls.update(overrides)
        return run_isolated_signing_gate(principal, self.job.job_id, **calls)


class SigningGateTests(unittest.TestCase):
    def assert_denied(self, reason, flow, **overrides):
        with self.assertRaisesRegex(GateDenied, f"^{reason}$"):
            flow.run(**overrides)
        self.assertEqual(flow.writes, [])
        self.assertNotIn("write", flow.events)

    def test_exact_verified_bytes_released_only_after_verification_on_either_route(self):
        for route in ROUTES:
            with self.subTest(route=route):
                flow = MockFlow(route)
                result = flow.run()
                self.assertEqual(flow.events, ["load", "provider", "verify", "write"])
                self.assertEqual(flow.writes, [result])
                self.assertIs(result.bytes_to_write, SIGNED_BYTES)
                self.assertEqual(result.output_sha256, digest(SIGNED_BYTES))
                self.assertEqual(result.signature_sha256, digest(SAMPLE_SIGNATURE))
                self.assertEqual(result.timestamp_sha256, digest(SIM_TIMESTAMP))
                self.assertEqual(result.binding.route, route)
                self.assertEqual(result.official_certificate_status, "pending-not-configured")
                self.assertEqual(result.destination, TEST_DESTINATION)
                self.assertEqual(result.trust_scope, "simulated-provider-verifier")

    def test_missing_and_malformed_timestamp_never_write(self):
        for route in ROUTES:
            for stamp, error in ((None, "timestamp_missing"), (b"", "timestamp_missing"),
                                 ("not bytes", "timestamp_malformed"), (b"bad CMS", "timestamp_malformed")):
                with self.subTest(route=route, stamp=stamp):
                    flow = MockFlow(route)
                    self.assert_denied(error, flow, provider=lambda req:
                                       replace(flow.sign(req), rfc3161_token=stamp))

    def test_rejected_timestamp_even_if_present_never_writes(self):
        for route in ROUTES:
            flow = MockFlow(route)
            self.assert_denied("timestamp_not_verified", flow, verifier=lambda req, result:
                               replace(flow.verify(req, result), rfc3161_status=Verdict.REJECTED))

    def test_verifier_false_throws_or_reports_bad_asset_signature_or_origin(self):
        def error(*args):
            raise ValueError("provider transport details must not appear")
        for route in ROUTES:
            for verify in (lambda *_: False, error):
                flow = MockFlow(route)
                self.assert_denied("verification_failed", flow, verifier=verify)
            for field in ("signature_status", "asset_binding_status", "origin_status"):
                with self.subTest(route=route, field=field):
                    flow = MockFlow(route)
                    self.assert_denied("verification_failed", flow, verifier=lambda req, result:
                                       replace(flow.verify(req, result), **{field: Verdict.REJECTED}))

    def test_provider_binding_mismatch_fails_before_verification(self):
        cases = {"job_id": "different-job", "route": "wrong-route",
                 "asset_sha256": "0"*64, "origin_sha256": ("0"*64,)}
        for route in ROUTES:
            for field, value in cases.items():
                with self.subTest(route=route, field=field):
                    flow = MockFlow(route)
                    self.assert_denied("provider_binding_mismatch", flow, provider=lambda req:
                                       replace(flow.sign(req), binding=replace(req.binding, **{field: value})))
                    self.assertEqual(flow.events, ["load", "provider"])
            flow = MockFlow(route)
            self.assert_denied("provider_binding_mismatch", flow, provider=lambda req:
                               replace(flow.sign(req), request_token="x"*32))
            self.assertEqual(flow.events, ["load", "provider"])

    def test_verifier_evidence_with_different_bytes_signature_timestamp_or_token_fails(self):
        for route in ROUTES:
            for field in ("output_sha256", "signature_sha256", "timestamp_sha256", "request_token"):
                with self.subTest(route=route, field=field):
                    flow = MockFlow(route)
                    self.assert_denied("verification_binding_mismatch", flow, verifier=lambda req, result:
                                       replace(flow.verify(req, result), **{field: "0"*64}))

    def test_provider_rejection_never_writes_or_retries(self):
        def rejected(*args):
            raise RuntimeError("unapproved mock, no fallback")
        for route in ROUTES:
            for provider in (lambda _: None, rejected):
                flow = MockFlow(route)
                self.assert_denied("provider_rejected", flow, provider=provider)
                self.assertEqual(flow.events, ["load"])

    def test_no_signed_provider_call_for_unauthorized_job_or_missing_original(self):
        flow = MockFlow("recording")
        self.assert_denied("job_not_authorized", flow, principal=AuthenticatedPrincipal("other"))
        self.assertEqual(flow.events, ["load"])
        flow = MockFlow("stems-master")
        flow.job = replace(flow.job, original_inputs=())
        self.assert_denied("invalid_job_asset_or_origin", flow)
        self.assertEqual(flow.events, ["load"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
