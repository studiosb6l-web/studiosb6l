"""Isolated C2PA export core. Not imported by the public site or Worker."""
from dataclasses import dataclass
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import re
from typing import Literal

FORMATS = {"audio/wav", "audio/mpeg"}
RULE = "X5344241F"
LABEL = "org.studiosb6l.production"
CAPTURE = "http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture"
CATALOG_KEYS = {"isrc", "ipi", "ppl", "vpl", "ddex"}
OPERATIONS = {
    "mix": "c2pa.edited",
    "master": "c2pa.edited",
    "trim": "c2pa.trimmed",
    "export": None,
}
SOURCES = {"unspecified", "known-ai-assisted", "known-ai-generated", "verified-non-ai"}


@dataclass(frozen=True)
class Ingredient:
    payload: bytes
    mime: str
    role: Literal["parentOf", "componentOf"]
    # Set True when the source has or is expected to contain an embedded credential.
    require_manifest: bool = True
    origin: str = "unspecified"


def _catalog(metadata):
    if metadata.keys() - CATALOG_KEYS:
        raise ValueError("Unsupported catalogue keys")
    data = {}
    for key, raw in metadata.items():
        if not isinstance(raw, str) or not re.fullmatch(r"[A-Za-z0-9-]{1,64}", raw):
            raise ValueError(f"Invalid catalogue identifier: {key}")
        data[key] = raw
    if "isrc" in data and not re.fullmatch(r"[A-Z]{2}[A-Z0-9]{3}[0-9]{7}", data["isrc"]):
        raise ValueError("ISRC must be a complete confirmed code without hyphens")
    return data


def prepare_manifest(title, mime, *, route, capture_device_only=False, ingredients=(),
                     operations=("export",), catalog=None, measured=None, confirmed_isrc=None):
    """Use application-owned evidence, never a public form's provenance checkbox."""
    if mime not in FORMATS or route not in {"stems-master", "recording"}:
        raise ValueError("Unsupported export route or format")
    if not isinstance(title, str) or not title.strip() or len(title) > 160:
        raise ValueError("Invalid title")
    if not operations or any(item not in OPERATIONS for item in operations):
        raise ValueError("Unknown transformation")
    if any(item.mime not in FORMATS or not item.payload or item.origin not in SOURCES
           or item.role not in {"parentOf", "componentOf"} for item in ingredients):
        raise ValueError("Unsupported or empty ingredient")
    if capture_device_only:
        if route != "recording" or ingredients:
            raise ValueError("Digital capture must originate in the recording path without imported ingredients")
        actions = [{"action": "c2pa.created", "digitalSourceType": CAPTURE}]
    else:
        parents = [i for i, item in enumerate(ingredients) if item.role == "parentOf"]
        if len(parents) != 1:
            raise ValueError("A derivative needs its original input as a parent ingredient")
        actions = [{"action": "c2pa.opened", "parameters": {"ingredientIds": [f"source-{parents[0]}"]}}]
    for i, item in enumerate(ingredients):
        if item.role == "componentOf":
            actions.append({"action": "c2pa.placed", "parameters": {"ingredientIds": [f"source-{i}"]}})
    for operation in operations:
        action = OPERATIONS[operation]
        if action and not any(existing["action"] == action for existing in actions):
            actions.append({"action": action})

    facts = {}
    for name, value in (measured or {}).items():
        if name not in {"verified_tuning_reference_hz", "applied_bass_control_hz"}:
            raise ValueError("Unsupported technical assertion")
        if type(value) not in {int, float} or not 1 <= value <= 24000:
            raise ValueError("Invalid measured technical assertion")
        facts[name] = value
    private_catalog = _catalog(catalog or {})
    # Only the trusted processing job may confirm the exact code for this version.
    if confirmed_isrc is None and "isrc" in private_catalog:
        raise ValueError("A catalogue ISRC requires explicit trusted version confirmation")
    if confirmed_isrc is not None:
        confirmed = _catalog({"isrc": confirmed_isrc})["isrc"]
        if private_catalog.get("isrc", confirmed) != confirmed:
            raise ValueError("The catalogue ISRC does not match the confirmed version")
        private_catalog["isrc"] = confirmed
    info = {
        "artist": "BANDA 6 LATINOS", "label": "STUDIOS B6L",
        "route": route, "performed_operations": list(operations),
    }
    if confirmed_isrc is not None:
        info["isrc"] = confirmed_isrc
    if facts:
        info.update(facts)
    # Silence or a direct microphone path is not a proof of human performance.
    # Preserve the source manifest by adding the exact bytes as the SDK ingredient.
    known_origins = [{"ingredient_index": i, "origin": item.origin}
                     for i, item in enumerate(ingredients)
                     if item.origin in {"known-ai-assisted", "known-ai-generated"}]
    if known_origins:
        info["declared_input_origins"] = known_origins
    return ({
        "title": title.strip(), "format": mime,
        "claim_generator_info": [{"name": "STUDIOS B6L / BANDA 6 LATINOS"}],
        "assertions": [{"label": "c2pa.actions.v2", "data": {"actions": actions}},
                       {"label": LABEL, "data": info}],
    }, private_catalog)


def _read(sdk, context, mime, payload):
    with sdk.Reader(mime, BytesIO(payload), context=context) as reader:
        return json.loads(reader.json()), str(reader.get_validation_state()).split(".")[-1].lower()


def _verify_signed_isrc(active_data, expected):
    assertions = [item.get("data") for item in active_data.get("assertions", [])
                  if item.get("label") == LABEL]
    if len(assertions) != 1 or not isinstance(assertions[0], dict):
        raise ValueError("Expected exactly one readable STUDIOS B6L signed assertion")
    data = assertions[0]
    if (expected is None and "isrc" in data) or (expected is not None and data.get("isrc") != expected):
        raise ValueError("The signed ISRC did not match the confirmed version")


def sign_export(audio, title, mime, *, sdk, context, signer, route, capture_device_only=False,
                ingredients=(), operations=("export",), catalog=None, measured=None,
                trust="production", confirmed_isrc=None):
    """Return one signed final and a private report; no uploads, writes or fallback.

    Only an isolated trusted caller may supply the signer and trust context. Use
    a production-appropriate trust list for production and a separately
    configured test anchor for synthetic validation.
    """
    if not isinstance(audio, bytes) or not audio or context is None or signer is None:
        raise ValueError("Encoded audio, signer and explicit validation context are required")
    if trust not in {"production", "test-only"}:
        raise ValueError("Invalid trust scope")
    ingredients = tuple(ingredients)
    manifest, identifiers = prepare_manifest(
        title, mime, route=route, capture_device_only=capture_device_only, ingredients=ingredients,
        operations=operations, catalog=catalog, measured=measured, confirmed_isrc=confirmed_isrc,
    )
    prior = []
    with sdk.Builder(json.dumps(manifest), context=context) as builder:
        for i, item in enumerate(ingredients):
            # Accept a genuinely unsigned source only if policy permits it.
            # Every readable prior manifest is checked, even if not expected.
            root = None
            try:
                data, state = _read(sdk, context, item.mime, item.payload)
            except sdk.C2paError as exc:
                if item.require_manifest or not str(exc).startswith("ManifestNotFound:"):
                    raise
            else:
                root = data.get("active_manifest")
                if not root or state not in {"valid", "trusted"}:
                    raise ValueError("Input ingredient credential absent or invalid")
            builder.add_ingredient(json.dumps({"label": f"source-{i}", "relationship": item.role}),
                                   item.mime, BytesIO(item.payload))
            prior.append({"sha256": sha256(item.payload).hexdigest(),
                          "required_manifest": root, "relationship": item.role,
                          "declared_origin": item.origin})
        dst = BytesIO()
        builder.sign(signer, mime, BytesIO(audio), dst)
    final = dst.getvalue()
    manifest_store, state = _read(sdk, context, mime, final)
    active = manifest_store.get("active_manifest")
    manifests = manifest_store.get("manifests") or {}
    active_data = manifests.get(active) or {}
    if not active_data or state != "trusted":
        raise ValueError("The new output credential was not verified as Trusted")
    _verify_signed_isrc(active_data, confirmed_isrc)
    active_ingredients = active_data.get("ingredients") or []
    if len(active_ingredients) != len(prior):
        raise ValueError("Ingredient count changed during signing")
    by_manifest = {item.get("active_manifest") for item in active_ingredients}
    if any(item["required_manifest"] not in manifests or item["required_manifest"] not in by_manifest
           for item in prior if item["required_manifest"]):
        raise ValueError("An input credential was not preserved as a linked ingredient")
    for item in prior:
        item["preserved_manifest"] = item.pop("required_manifest")
    report = {
        "rule": RULE, "sha256": sha256(final).hexdigest(), "trust_scope": trust,
        "validation_state": state, "active_manifest": active, "ingredients": prior,
        "manifest_store": manifest_store, "catalogue": identifiers, "route": route,
        "signed_version_isrc": confirmed_isrc,
        "artist": "BANDA 6 LATINOS", "label": "STUDIOS B6L", "report_destination": "127",
    }
    if trust == "test-only":
        report["official_certificate_status"] = "pending-not-configured"
        report["signing_certificate_scope"] = "local-test-anchor-only"
    return final, report

def save_private_report(folder_127, report):
    """Write a new local report without changing prior evidence or sending externally."""
    folder = Path(folder_127)
    digest = report.get("sha256", "")
    if folder.name != "127" or folder.is_symlink() or not folder.is_dir():
        raise ValueError("Pass the existing private folder named 127")
    if report.get("rule") != RULE or not re.fullmatch(r"[a-f0-9]{64}", digest):
        raise ValueError("Invalid report")
    name = f"{RULE}-{digest[:16]}.json"
    payload = (json.dumps(report, ensure_ascii=False, indent=2) + "\n").encode()
    fd = os.open(folder / name, os.O_CREAT | os.O_EXCL | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, "wb") as stream:
        stream.write(payload)
    return folder / name
