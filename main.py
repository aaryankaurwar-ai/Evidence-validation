from excel.excel_reader import extract_evidence_urls

from sharepoint.shared_link_resolver import (
    resolve_share_link
)

from sharepoint.file_download import (
    download_from_sharepoint_url
)


excel_file = "Reimbuersement Policy TEST - MAIN.xlsx"

urls = extract_evidence_urls(excel_file)

print("\nEvidence URLs Found:\n")

for url in urls:

    print(url)

    try:

        resolved_file = resolve_share_link(url)

        print("\nResolved File:")
        print(resolved_file)

        download_from_sharepoint_url(
            download_url=resolved_file["download_url"],
            output_name=resolved_file["file_name"]
        )

    except Exception as e:

        print("\nError Processing URL:")
        print(str(e))