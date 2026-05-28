import os
import requests

from auth.auth_handler import get_access_token
from sharepoint.site_access import get_site_id

from sharepoint.folder_manager import (
    ensure_folder_structure
)


def generate_share_link(file_id):

    access_token = get_access_token()

    site_id = get_site_id()

    endpoint = (
        f"https://graph.microsoft.com/v1.0/sites/"
        f"{site_id}/drive/items/"
        f"{file_id}/createLink"
    )

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json"
    }

    payload = {
        "type": "view",
        "scope": "organization"
    }

    response = requests.post(
        endpoint,
        headers=headers,
        json=payload
    )

    print("\nGenerating Share Link")
    print("Status Code:", response.status_code)

    response.raise_for_status()

    data = response.json()

    return data["link"]["webUrl"]


def upload_file_to_sharepoint(
    user_email,
    audit_name,
    rcm_id,
    local_file_path
):

    access_token = get_access_token()

    site_id = get_site_id()

    folder_path = ensure_folder_structure(
        user_email=user_email,
        audit_name=audit_name,
        rcm_id=rcm_id
    )

    file_name = os.path.basename(
        local_file_path
    )

    upload_endpoint = (
        f"https://graph.microsoft.com/v1.0/sites/"
        f"{site_id}/drive/root:/{folder_path}/"
        f"{file_name}:/content"
    )

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/octet-stream"
    }

    with open(local_file_path, "rb") as file_data:

        response = requests.put(
            upload_endpoint,
            headers=headers,
            data=file_data
        )

    print("\nUploading File:")
    print(file_name)

    print("Status Code:")
    print(response.status_code)

    response.raise_for_status()

    uploaded_file = response.json()

    # Generate shareable evidence link
    shareable_link = generate_share_link(
        uploaded_file["id"]
    )

    return {

        "file_name":
            uploaded_file["name"],

        "sharepoint_path":
            folder_path,

        "sharepoint_file_id":
            uploaded_file["id"],

        "web_url":
            uploaded_file["webUrl"],

        "shareable_link":
            shareable_link
    }