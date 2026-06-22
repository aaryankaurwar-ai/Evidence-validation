# Backend-only evidence change detector (PRODUCER half).
#
# Periodically (run on a cron / scheduler) this sweeps every evidence file
# mapped to an RCM row, asks Microsoft Graph for the file's current metadata,
# and compares the `cTag` against the baseline stored in metadata.json.
#
#   cTag changes ONLY when the file's binary content changes — so a different
#   cTag means the auditor actually replaced/edited the evidence document, not
#   just renamed or moved it. That is exactly the "capture changes after some
#   time through metadata" signal.
#
# This module does NOT validate. When it finds that an already-uploaded
# evidence document changed, it appends a "pending" entry to the
# `revalidation_queue` in metadata.json and refreshes the stored cTag baseline.
# The separate row-validation process (CONSUMER) reads that queue and runs the
# actual AI validation — the two halves stay decoupled.
#
# Hand-off contract (one queue entry):
#     {
#       "id": "<uuid>",
#       "audit_id": "...", "rcm_id": "...", "row_number": 7,
#       "control_id": "...", "uploaded_by": "...",
#       "changed_files": ["row-7-1 - evidence.pdf", ...],
#       "old_cTag": "...", "new_cTag": "...",
#       "status": "pending",            # consumer flips to "done"
#       "detected_at": "<iso8601>", "processed_at": null, "result_label": null
#     }
#
# Run as:
#     python -m validation.change_detector --seed-only  # record baselines, enqueue nothing
#     python -m validation.change_detector --dry-run    # report changes, enqueue nothing
#     python -m validation.change_detector              # detect + enqueue

import sys
import argparse
import logging
from collections import defaultdict

import requests

from auth.auth_handler import get_access_token
from sharepoint.site_access import get_site_id
from database.metadata_store import (
    get_all_rcm_evidence_mappings,
    update_mapping_change_state,
    enqueue_revalidation,
)

logger = logging.getLogger("complieaze-change-detector")


def _is_real_sharepoint_mapping(mapping):
    """Skip the offline-fallback mappings (see upload_rcm_evidence): those carry
    a local '/temp/uploads/...' link and a random uuid id that never existed in
    SharePoint, so querying Graph for them only yields noise."""
    link = str(mapping.get("shareable_link", ""))
    return link.startswith("http")


def _graph_item_by_id(file_id):
    """Fetch a driveItem's live metadata by id. Returns the JSON dict, or None
    if the item cannot be read (deleted, permission, network)."""
    try:
        access_token = get_access_token()
        site_id = get_site_id()
        url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drive/items/{file_id}"
        headers = {"Authorization": f"Bearer {access_token}"}
        res = requests.get(url, headers=headers, timeout=30)
        if res.status_code == 404:
            return None  # file was deleted/replaced on SharePoint
        res.raise_for_status()
        return res.json()
    except Exception as e:
        logger.warning(f"Could not fetch metadata for file {file_id}: {e}")
        return None


def _changed_file_info(mapping, meta, old_ctag):
    """Build the descriptive record of a changed document that is handed to the
    row-validation process. It carries everything the consumer needs to locate,
    download, and validate the file without calling back into this module."""
    modified_by = ""
    try:
        modified_by = (meta.get("lastModifiedBy", {}).get("user", {}).get("displayName")
                       or meta.get("lastModifiedBy", {}).get("user", {}).get("email") or "")
    except Exception:
        modified_by = ""
    return {
        "sharepoint_file_id": mapping["sharepoint_file_id"],
        "file_name": mapping.get("evidence_file_name", meta.get("name", "")),
        # The shareable link is what the existing evidence extractor consumes
        # (validation/evidence_extractor.extract_evidence_text).
        "shareable_link": mapping.get("shareable_link", ""),
        "web_url": meta.get("webUrl", ""),
        # Short-lived direct download URL from Graph (may expire — prefer
        # shareable_link for a durable handle).
        "download_url": meta.get("@microsoft.graph.downloadUrl", ""),
        "old_cTag": old_ctag,
        "new_cTag": meta.get("cTag"),
        "last_modified": meta.get("lastModifiedDateTime", ""),
        "last_modified_by": modified_by,
        "size": meta.get("size", 0),
    }


def run(seed_only=False, dry_run=False):
    """One detection pass over every mapped evidence file."""
    mappings = get_all_rcm_evidence_mappings()
    if not mappings:
        logger.info("No evidence mappings found — nothing to check.")
        return []

    # Group by the row that owns the evidence; a row may have several files.
    groups = defaultdict(list)
    skipped_local = 0
    for m in mappings:
        if not _is_real_sharepoint_mapping(m):
            skipped_local += 1
            continue
        key = (m["audit_id"], m["rcm_id"], m["row_number"], m.get("uploaded_by", "rajan@company.com"))
        groups[key].append(m)

    checked = changed_rows = enqueued = missing = 0
    enqueued_entries = []

    for (audit_id, rcm_id, row_number, user_email), row_mappings in groups.items():
        live_meta = {}
        changed_files = []
        is_change = is_new = False

        for m in row_mappings:
            checked += 1
            meta = _graph_item_by_id(m["sharepoint_file_id"])
            if meta is None:
                missing += 1
                continue
            live_meta[m["sharepoint_file_id"]] = meta
            live_ctag = meta.get("cTag")
            baseline = m.get("cTag")
            if baseline is None:
                # Never seen before — newly uploaded file. The upload-time
                # validation already covered it, so just seed the baseline.
                is_new = True
            elif baseline != live_ctag:
                # Real content change to an already-validated document — capture
                # its full descriptive info for the row-validation process.
                is_change = True
                changed_files.append(_changed_file_info(m, meta, baseline))

        if not (is_change or is_new):
            continue

        def _refresh_baselines():
            for m in row_mappings:
                meta = live_meta.get(m["sharepoint_file_id"])
                if meta:
                    update_mapping_change_state(
                        audit_id, rcm_id, m["sharepoint_file_id"],
                        cTag=meta.get("cTag"), last_modified=meta.get("lastModifiedDateTime"))

        # New-but-unseen file with no real change → seed silently, never enqueue.
        if is_new and not is_change:
            if not dry_run:
                _refresh_baselines()
            continue

        changed_rows += 1

        if seed_only:
            _refresh_baselines()
            logger.info(f"[seed] baseline recorded for {rcm_id} row {row_number}")
            continue

        changed_names = ", ".join(f["file_name"] for f in changed_files)
        if dry_run:
            logger.info(f"[dry-run] evidence changed: {rcm_id} row {row_number} ({changed_names})")
            continue

        entry_id = enqueue_revalidation(
            audit_id=audit_id, rcm_id=rcm_id, row_number=row_number,
            control_id=row_mappings[0].get("control_id"),
            changed_files=changed_files,
            old_cTag=changed_files[0]["old_cTag"], new_cTag=changed_files[0]["new_cTag"],
            uploaded_by=user_email,
        )
        _refresh_baselines()  # so the same change isn't enqueued again next pass
        enqueued += 1
        enqueued_entries.append(entry_id)
        logger.info(f"Enqueued re-validation: {rcm_id} row {row_number} (queue id {entry_id})")

    logger.info(
        f"Pass complete — files checked: {checked}, missing/deleted: {missing}, "
        f"local-fallback skipped: {skipped_local}, changed rows: {changed_rows}, enqueued: {enqueued}"
    )
    return enqueued_entries


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Detect evidence document changes via SharePoint metadata and enqueue rows for re-validation.")
    parser.add_argument("--seed-only", action="store_true",
                        help="Only record current cTag baselines; enqueue nothing.")
    parser.add_argument("--dry-run", action="store_true",
                        help="Report which rows changed but do not enqueue.")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO,
                        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    run(seed_only=args.seed_only, dry_run=args.dry_run)
    return 0


if __name__ == "__main__":
    sys.exit(main())
