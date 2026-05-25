import pandas as pd


def extract_evidence_urls(file_path):

    # Header starts from Excel row 5
    df = pd.read_excel(file_path, header=4)

    print("\nColumns Found:")
    print(df.columns)

    evidence_urls = []

    for index, row in df.iterrows():

        url = row.get("Evidence")

        if pd.notna(url):
            evidence_urls.append(url)

    return evidence_urls