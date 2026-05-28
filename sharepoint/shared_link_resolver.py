# Purpose: 
# Convert shared SharePoint URL
# → downloadable Graph API resource

import base64
import requests

from auth.auth_handler import get_access_token


def encode_sharepoint_url(share_url):

    base64_value = base64.b64encode(
        share_url.encode("utf-8")
    ).decode("utf-8")

    base64_value = base64_value.rstrip("=")

    base64_value = base64_value.replace("/", "_")
    base64_value = base64_value.replace("+", "-")

    return f"u!{base64_value}"


def resolve_share_link(share_url):

    access_token = get_access_token()

    encoded_url = encode_sharepoint_url(share_url)

    endpoint = (
        f"https://graph.microsoft.com/v1.0/shares/"
        f"{encoded_url}/driveItem"
    )

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    response = requests.get(endpoint, headers=headers)

    print("\nStatus Code:", response.status_code)

    response.raise_for_status()

    data = response.json()

    # Folder detection
    if "folder" in data:

        return {
            "type": "folder",
            "folder_name": data["name"],
            "id": data["id"]
        }

    # File response
    return {
        "type": "file",
        "file_name": data["name"],
        "download_url": data["@microsoft.graph.downloadUrl"],
        "id": data["id"]
    }