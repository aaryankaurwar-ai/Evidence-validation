import requests

from auth.auth_handler import get_access_token
from sharepoint.site_access import get_site_id


def list_files(folder_path):

    access_token = get_access_token()

    site_id = get_site_id()

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    endpoint = (
        f"https://graph.microsoft.com/v1.0/sites/"
        f"{site_id}/drive/root:/{folder_path}:/children"
    )

    print("Endpoint:")
    print(endpoint)

    response = requests.get(endpoint, headers=headers)

    print("\nStatus Code:", response.status_code)
    print(response.text)

    response.raise_for_status()

    data = response.json()

    files = []

    for item in data["value"]:

        files.append({
            "name": item["name"],
            "type": "folder" if "folder" in item else "file",
            "id": item["id"],
            "child_count": item.get("folder", {}).get("childCount", 0) if "folder" in item else 0,
            "last_modified": item.get("lastModifiedDateTime", ""),
            "size": item.get("size", 0),
            "web_url": item.get("webUrl", "")
        })

    return files