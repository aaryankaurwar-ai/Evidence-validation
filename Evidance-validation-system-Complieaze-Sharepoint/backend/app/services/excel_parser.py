import pandas as pd
import numpy as np


def _clean(val):
    if val is None:
        return None
    s = str(val).strip()
    if s in ('nan', 'None', '', '-', 'NaT'):
        return None
    return s


def _find_col(df, candidates, exact=False):
    for col in df.columns:
        col_clean = str(col).replace('\n', ' ').strip()
        for candidate in candidates:
            if exact:
                if col_clean.lower() == candidate.lower():
                    return col
            else:
                if candidate.lower() in col_clean.lower():
                    return col
    return None


def parse_rcm_excel(file_path: str) -> list[dict]:
    df_raw = pd.read_excel(file_path, header=None)

    header_row_idx = None
    for i, row in df_raw.iterrows():
        row_values = [str(v).strip() for v in row.values if pd.notna(v) and str(v).strip()]
        if any('Suggestive Test Performed' in v for v in row_values):
            header_row_idx = i
            break

    if header_row_idx is None:
        raise ValueError("Could not find 'Suggestive Test Performed' column in the Excel file.")

    df = pd.read_excel(file_path, header=header_row_idx)

    # Skip the description row immediately after the header
    df = df.iloc[1:].reset_index(drop=True)

    suggestive_col = _find_col(df, ['Suggestive Test Performed'])
    evidence_col = _find_col(df, ['Evidence'], exact=True)
    if not evidence_col:
        # Fall back to non-exact match, but avoid "Evidences" or longer names
        for col in df.columns:
            col_clean = str(col).replace('\n', ' ').strip()
            if col_clean.lower() == 'evidence':
                evidence_col = col
                break
        if not evidence_col:
            # Find shortest column name containing just "Evidence"
            candidates = [(col, str(col).replace('\n', ' ').strip())
                          for col in df.columns
                          if str(col).replace('\n', ' ').strip().lower() == 'evidence']
            if candidates:
                evidence_col = candidates[0][0]

    if not suggestive_col:
        raise ValueError("'Suggestive Test Performed' column not found.")
    if not evidence_col:
        raise ValueError("'Evidence' column not found.")

    sr_no_col = _find_col(df, ['Sr No', 'Sr. No', 'Sr.No'])
    process_col = _find_col(df, ['Process'])
    sub_process_col = _find_col(df, ['Sub process Name', 'Sub Process Name', 'Sub Process'])
    risk_col = _find_col(df, ['Risk Description'])
    control_col = _find_col(df, ['Control Description'])
    sample_col = _find_col(df, ['Sample Size', 'Sample size', 'Sample'])

    extracted = []
    current_process = None
    current_sub_process = None
    current_sr_no = None
    current_risk = None
    current_control = None

    for idx, row in df.iterrows():
        sr_no = _clean(row[sr_no_col]) if sr_no_col else None
        process = _clean(row[process_col]) if process_col else None
        sub_process = _clean(row[sub_process_col]) if sub_process_col else None
        risk = _clean(row[risk_col]) if risk_col else None
        control = _clean(row[control_col]) if control_col else None
        sample = _clean(row[sample_col]) if sample_col else None

        # Carry forward context from "anchor" rows
        if sr_no:
            current_sr_no = sr_no
        if process:
            current_process = process
        if sub_process:
            current_sub_process = sub_process
        if risk:
            current_risk = risk
        if control:
            current_control = control

        suggestive_val = _clean(row[suggestive_col])
        evidence_val = _clean(row[evidence_col])

        # Only keep rows that have data in either key column
        if not suggestive_val and not evidence_val:
            continue

        link_status = 'missing' if not evidence_val else 'unchecked'

        extracted.append({
            'row_number': int(idx) + header_row_idx + 3,  # approximate Excel row number
            'sr_no': current_sr_no,
            'process': current_process,
            'sub_process': current_sub_process,
            'risk_description': current_risk,
            'control_description': current_control,
            'sample_size': sample,
            'suggestive_test_performed': suggestive_val,
            'evidence_link': evidence_val,
            'evidence_link_status': link_status,
        })

    return extracted
