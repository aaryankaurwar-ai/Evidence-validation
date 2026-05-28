import pandas as pd


def parse_audit_excel(file_path):
    """
    Reads the audit Excel sheet and extracts all columns dynamically.
    Row headers start from row 5.
    """

    # Read excel starting from row 5
    df = pd.read_excel(
        file_path,
        header=4  # row 5 in Excel
    )

    # Rename columns safely
    df.columns = [str(col).strip() for col in df.columns]

    print("\nDetected Columns:\n")
    print(df.columns.tolist())

    extracted_rows = []

    for index, row in df.iterrows():

        test_procedure = row.get("Test Procedure")
        suggestive_test = row.get("Suggestive Test Performed")
        evidence_url = row.get("Evidence")

        # Skip rows where there is no Test Procedure described
        if pd.isna(test_procedure) or str(test_procedure).strip() == "":
            continue

        clean_evidence = ""
        if not pd.isna(evidence_url):
            clean_evidence = str(evidence_url).strip()

        # Build row object with all fields dynamically
        row_data = {
            "excel_row": index + 6,
            "test_procedure": str(test_procedure).strip(),
            "suggestive_test": str(suggestive_test).strip() if not pd.isna(suggestive_test) else "",
            "evidence_url": clean_evidence
        }

        # Populate all Excel columns dynamically
        for col in df.columns:
            val = row.get(col)
            row_data[col] = str(val).strip() if not pd.isna(val) else ""

        extracted_rows.append(row_data)

    return extracted_rows