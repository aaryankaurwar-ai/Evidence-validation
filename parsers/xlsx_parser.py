import pandas as pd


def parse_xlsx(file_path):

    sheets = pd.read_excel(
        file_path,
        sheet_name=None
    )

    text = ""

    for sheet_name, df in sheets.items():

        text += f"\nSheet: {sheet_name}\n"

        text += df.to_string()

    return text