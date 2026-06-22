# Backend-only re-validation worker (CONSUMER half).
#
# Drains the `revalidation_queue` produced by validation.change_detector and
# re-validates each flagged RCM row, then writes the verdict back into the RCM
# workbook and metadata.json. It shares the SAME validation core as the
# on-upload trigger (validation.row_validation), so both produce identical
# results.
#
# Run as:
#     python -m validation.revalidation_worker            # process pending jobs
#     python -m validation.revalidation_worker --dry-run  # score + log, no write-back

import os
import sys
import shutil
import argparse
import logging
import urllib.parse
from collections import defaultdict

import requests

from auth.auth_handler import get_access_token
from sharepoint.site_access import get_site_id
from sharepoint.file_download import download_from_sharepoint_url
from validation.rcm_validator import is_configured
from validation.row_validation import (
    get_row_test_texts,
    validate_row_evidence,
    write_result_to_sheet,
    merge_row_results,
)
from database.metadata_store import (
    get_revalidation_queue,
    mark_revalidation_done,
    log_activity,
)

logger = logging.getLogger("complieaze-revalidation-worker")

RCM_CACHE_DIR = "temp/rcm_cache"


def _workbook_path(user_email, audit_id, rcm_id):
    return f"Master Folder/Users/{user_email}/{audit_id}/{rcm_id}/{rcm_id}.xlsx"


def _graph_item_by_path(path):
    access_token = get_access_token()
    site_id = get_site_id()
    encoded = urllib.parse.quote(path)
    url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drive/root:/{encoded}"
    res = requests.get(url, headers={"Authorization": f"Bearer {access_token}"}, timeout=30)
    res.raise_for_status()
    return res.json()


def _upload_workbook(path, local_path):
    access_token = get_access_token()
    site_id = get_site_id()
    encoded = urllib.parse.quote(path)
    url = f"https://graph.microsoft.com/v1.0/sites/{site_id}/drive/root:/{encoded}:/content"
    headers = {"Authorization": f"Bearer {access_token}", "Content-Type": "application/octet-stream"}
    with open(local_path, "rb") as fd:
        res = requests.put(url, headers=headers, data=fd)
    res.raise_for_status()
    return res.json()


def run(dry_run=False):
    pending = get_revalidation_queue("pending")
    if not pending:
        logger.info("Re-validation queue is empty — nothing to do.")
        return

    if not is_configured():
        logger.error("LLM validator is not configured (set AZURE_OPENAI_API_KEY or OPENAI_API_KEY). Aborting.")
        return

    # Group jobs by workbook so each RCM is downloaded/parsed/uploaded once.
    groups = defaultdict(list)
    for job in pending:
        key = (job.get("uploaded_by", "rajan@company.com"), job["audit_id"], job["rcm_id"])
        groups[key].append(job)

    total_done = 0
    for (user_email, audit_id, rcm_id), jobs in groups.items():
        logger.info(f"Processing {len(jobs)} changed row(s) in {rcm_id} ({audit_id})")
        wb_path = _workbook_path(user_email, audit_id, rcm_id)

        try:
            item = _graph_item_by_path(wb_path)
            local_path = download_from_sharepoint_url(item["@microsoft.graph.downloadUrl"], f"{rcm_id}.xlsx")
        except Exception as e:
            logger.error(f"Could not download workbook for {rcm_id}: {e} — skipping this RCM.")
            continue

        test_by_row = get_row_test_texts(local_path)

        import openpyxl
        wb = openpyxl.load_workbook(local_path)
        sheet = wb.active

        row_results, done_ids = [], []
        for job in jobs:
            row_number = job["row_number"]
            s_test, t_proc = test_by_row.get(row_number, ("", ""))
            if row_number not in test_by_row:
                logger.warning(f"Row {row_number} not found by either parser in {rcm_id}; validating with empty test text.")

            result = validate_row_evidence(audit_id, rcm_id, row_number, s_test, t_proc)
            result["revalidated"] = True
            logger.info(f"  row {row_number}: {result['label']} (score {result.get('score')})")

            if dry_run:
                continue

            write_result_to_sheet(sheet, result)
            row_results.append(result)
            done_ids.append(job["id"])

        if dry_run:
            if os.path.exists(local_path):
                os.remove(local_path)
            continue

        try:
            wb.save(local_path)
            _upload_workbook(wb_path, local_path)
            try:
                os.makedirs(RCM_CACHE_DIR, exist_ok=True)
                shutil.copyfile(local_path, os.path.join(RCM_CACHE_DIR, f"{user_email}_{audit_id}_{rcm_id}.xlsx"))
            except Exception as e:
                logger.warning(f"Could not refresh local RCM cache: {e}")

            merge_row_results(audit_id, rcm_id, row_results)
            for job, rr in zip(jobs, row_results):
                mark_revalidation_done(job["id"], result_label=rr["label"])
            total_done += len(done_ids)
            log_activity(
                action="REVALIDATE_ON_CHANGE",
                details=f"Re-validated {len(done_ids)} changed row(s) in RCM '{rcm_id}'",
                user_email=user_email,
            )
            logger.info(f"  {rcm_id}: wrote back {len(done_ids)} row(s) and re-uploaded workbook.")
        except Exception as e:
            logger.error(f"Write-back failed for {rcm_id}: {e} — jobs left pending for retry.")
        finally:
            if os.path.exists(local_path):
                os.remove(local_path)

    logger.info(f"Worker complete — {total_done} row(s) re-validated and written back.")


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Drain the re-validation queue: validate changed RCM rows and write results back.")
    parser.add_argument("--dry-run", action="store_true",
                        help="Validate and log, but do not write to the workbook or mark jobs done.")
    args = parser.parse_args(argv)

    logging.basicConfig(level=logging.INFO,
                        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    run(dry_run=args.dry_run)
    return 0


if __name__ == "__main__":
    sys.exit(main())
