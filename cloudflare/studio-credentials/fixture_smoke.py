"""Opt-in local WAV/MP3 C2PA test. Never use as a production signer.

Usage: python -B fixture_smoke.py --isolated-test [--out /path/to/NEW/directory]
With --out, deliver only the signed derivative and its private report.
Requires c2pa-python==0.39.2, cryptography and FFmpeg locally.
"""
import argparse
from datetime import datetime, timezone, timedelta
from pathlib import Path
import c2pa
import hashlib
import io
import json
import subprocess
import wave
from cryptography import x509
from cryptography.x509.oid import NameOID, ExtendedKeyUsageOID
from cryptography.hazmat.primitives import serialization, hashes
from cryptography.hazmat.primitives.asymmetric import ec
from sign_audio import sign_export, Ingredient, save_private_report


def read_state(mime, data, context=None):
    with c2pa.Reader(mime, io.BytesIO(data), context=context) as rd:
        return str(rd.get_validation_state()).split(".")[-1].lower()


def ephemeral_test_signer():
    t=datetime.now(timezone.utc)
    root_key=ec.generate_private_key(ec.SECP256R1())
    leaf_key=ec.generate_private_key(ec.SECP256R1())
    root_name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'B6L Local C2PA Test Root — TEST ONLY')])
    leaf_name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'B6L C2PA Fixture — TEST ONLY')])
    def make(name,issuer,pub,issuer_key,ca):
        d=x509.CertificateBuilder().subject_name(name).issuer_name(issuer).public_key(pub).serial_number(x509.random_serial_number()).not_valid_before(t-timedelta(days=1)).not_valid_after(t+timedelta(days=30))
        d=d.add_extension(x509.BasicConstraints(ca=ca,path_length=0 if ca else None),True).add_extension(x509.KeyUsage(True,not ca,False,False,False,ca,ca,False,False),True).add_extension(x509.SubjectKeyIdentifier.from_public_key(pub),False).add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(issuer_key.public_key()),False)
        if not ca: d=d.add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.EMAIL_PROTECTION]),True)
        return d.sign(issuer_key,hashes.SHA256()).public_bytes(serialization.Encoding.PEM)
    root=make(root_name,root_name,root_key.public_key(),root_key,True)
    leaf=make(leaf_name,root_name,leaf_key.public_key(),root_key,False)
    context=c2pa.Context.from_dict({'trust':{'user_anchors':root.decode()},'verify':{'verify_trust':True}})
    key=leaf_key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption())
    signer=c2pa.Signer.from_info(c2pa.C2paSignerInfo(b'es256',leaf+root,key,None))
    return context, signer, root


def silence(frames):
    b = io.BytesIO()
    with wave.open(b, "wb") as w:
        w.setparams((2, 3, 48000, 0, "NONE", "not compressed"))
        w.writeframes(bytes(frames * 6))
    return b.getvalue()


def smoke(out):
    context, signer, root = ephemeral_test_signer()
    capture, capture_report = sign_export(
        silence(24000), "TEST ONLY — simulated recording route", "audio/wav",
        sdk=c2pa, context=context, signer=signer, route="recording",
        capture_device_only=True, trust="test-only",
    )
    assert capture_report["route"] == "recording" and not capture_report["ingredients"]
    parent_hash = hashlib.sha256(capture).hexdigest()
    ingredient = Ingredient(capture, "audio/wav", "parentOf")
    raw = silence(12000)
    final, report = sign_export(
        raw, "Amostra de ensaio C2PA (silêncio)", "audio/wav",
        sdk=c2pa, context=context, signer=signer, route="stems-master",
        ingredients=(ingredient,), operations=("trim", "export"), trust="test-only",
    )
    assert hashlib.sha256(capture).hexdigest() == parent_hash
    assert hashlib.sha256(final).hexdigest() == report["sha256"]
    with wave.open(io.BytesIO(final), "rb") as w:
        assert (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()) == (2, 3, 48000, 12000)
        assert not any(w.readframes(12000))
    with c2pa.Reader("audio/wav", io.BytesIO(final), context=context) as rd:
        assert rd.is_embedded()
        manifest = rd.get_active_manifest()
    studio = next(a["data"] for a in manifest["assertions"] if a["label"] == "org.studiosb6l.production")
    assert studio["artist"] == "BANDA 6 LATINOS" and studio["label"] == "STUDIOS B6L"
    assert "isrc" not in studio
    assert len(report["manifest_store"]["manifests"]) == 2
    assert report["ingredients"][0]["preserved_manifest"] == capture_report["active_manifest"]
    default = read_state("audio/wav", final)
    assert default != "trusted"
    # Change one byte of PCM only in a throwaway copy and check validation.
    broken = bytearray(final)
    pos = 12
    while broken[pos:pos+4] != b"data":
        length = int.from_bytes(broken[pos+4:pos+8], "little")
        assert pos + 8 + length < len(broken)
        pos += 8 + length + (length & 1)
    broken[pos + 8] ^= 1
    tamper = read_state("audio/wav", broken, context)
    assert tamper not in {"trusted", "valid"}

    mp3 = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-f", "wav", "-i", "pipe:0",
         "-codec:a", "libmp3lame", "-b:a", "320k", "-f", "mp3", "pipe:1"],
        input=raw, stdout=subprocess.PIPE, check=True, timeout=30
    ).stdout
    _, mp3_report = sign_export(
        mp3, "TEST ONLY — MP3 route simulation", "audio/mpeg",
        sdk=c2pa, context=context, signer=signer, route="stems-master",
        ingredients=(ingredient,), operations=("trim", "export"), trust="test-only",
    )
    assert mp3_report["validation_state"] == "trusted"
    # Separate format-only fixture. Never the ISRC of a real recording.
    fake_code = "ZZZZZ0000000"
    coded, coded_report = sign_export(
        raw, "TEST ONLY — artificial ISRC format", "audio/wav",
        sdk=c2pa, context=context, signer=signer, route="stems-master",
        ingredients=(ingredient,), trust="test-only", confirmed_isrc=fake_code,
    )
    with c2pa.Reader("audio/wav", io.BytesIO(coded), context=context) as rd:
        assert rd.is_embedded()
        manifest = rd.get_active_manifest()
    assert next(a["data"]["isrc"] for a in manifest["assertions"]
                if a["label"] == "org.studiosb6l.production") == fake_code
    assert coded_report["ingredients"][0]["preserved_manifest"] == capture_report["active_manifest"]
    assert hashlib.sha256(coded).hexdigest() == coded_report["sha256"]
    assert coded.count(fake_code.encode()) == 1
    tampered_isrc = coded.replace(fake_code.encode(), b"ZZZZZ0000001", 1)
    assert read_state("audio/wav", tampered_isrc, context) not in {"valid", "trusted"}
    for src, capture_only in ((raw, False), (capture, True)):
        try:
            sign_export(raw, "TEST ONLY — invalid request", "audio/wav", sdk=c2pa,
                        context=context, signer=signer, route="recording",
                        capture_device_only=capture_only,
                        ingredients=(Ingredient(src, "audio/wav", "parentOf"),), trust="test-only")
        except (ValueError, c2pa.C2paError):
            pass
        else:
            raise AssertionError("Invalid provenance request was accepted")
    report.update({
        "proof_kind": "Silêncio sintético sem obra ou ISRC. Simulação local do núcleo das duas rotas, não é uma exportação de produção.",
        "source_unchanged": True, "without_test_anchor": default, "tamper_check": tamper,
        "public_test_root_pem": root.decode(),
    })
    if out:
        out.mkdir(mode=0o700, parents=False, exist_ok=False)
        finished = out / "Terminado"
        finished.mkdir(mode=0o700)
        folder_127 = out / "127"
        folder_127.mkdir(mode=0o700)
        (finished / "Amostra C2PA - TESTE.wav").write_bytes(final)
        save_private_report(folder_127, report)
    print(json.dumps({
        "sha256": report["sha256"], "validation": report["validation_state"],
        "without_test_anchor": default, "tamper_check": tamper, "manifests": 2,
        "bytes": len(final), "simulated_capture": capture_report["validation_state"],
        "simulated_stems_mp3": mp3_report["validation_state"],
        "synthetic_isrc_readback": "verified-exact", "synthetic_isrc_tamper_check": "rejected",
    }))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--isolated-test", action="store_true", required=True)
    cli.add_argument("--out", type=Path)
    args = cli.parse_args()
    smoke(args.out)
