import os

from parsers.excel_parser import parse_audit_excel

from sharepoint.shared_link_resolver import (
    resolve_share_link
)

from sharepoint.file_download import (
    download_from_sharepoint_url
)


def process_audit_evidence(excel_file):

    parsed_rows = parse_audit_excel(excel_file)

    processed_evidence = []

    for row in parsed_rows:

        evidence_url = row["evidence_url"]

        # Skip placeholder rows
        if "To be filled" in evidence_url:
            continue

        try:

            resolved_file = resolve_share_link(
                evidence_url
            )

            # Skip folders
            if resolved_file["type"] == "folder":

                print(
                    f"Skipping Folder: "
                    f"{resolved_file['folder_name']}"
                )

                continue

            downloaded_path = (
                download_from_sharepoint_url(
                    download_url=resolved_file[
                        "download_url"
                    ],
                    output_name=resolved_file[
                        "file_name"
                    ]
                )
            )

            processed_evidence.append({

                "excel_row": row["excel_row"],

                "test_procedure":
                    row["test_procedure"],

                "suggestive_test":
                    row["suggestive_test"],

                "evidence_url":
                    evidence_url,

                "file_name":
                    resolved_file["file_name"],

                "local_file_path":
                    downloaded_path,

                "file_type":
                    os.path.splitext(
                        resolved_file["file_name"]
                    )[1]

            })

        except Exception as e:

            print("\nERROR PROCESSING FILE:")
            print(e)

    return processed_evidence