import requests

from auth.auth_handler import get_access_token
from sharepoint.site_access import get_site_id


def check_folder_exists(parent_path, folder_name):

    access_token = get_access_token()

    site_id = get_site_id()

    endpoint = (
        f"https://graph.microsoft.com/v1.0/sites/"
        f"{site_id}/drive/root:/{parent_path}:/children"
    )

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    response = requests.get(
        endpoint,
        headers=headers
    )

    response.raise_for_status()

    items = response.json().get("value", [])

    for item in items:

        if (
            item["name"] == folder_name
            and "folder" in item
        ):

            return True

    return False


def create_folder(parent_path, folder_name):

    access_token = get_access_token()

    site_id = get_site_id()

    endpoint = (
        f"https://graph.microsoft.com/v1.0/sites/"
        f"{site_id}/drive/root:/{parent_path}:/children"
    )

    headers = {
        "Authorization": f"Bearer {access_token}",
        "Content-Type": "application/json"
    }

    payload = {
        "name": folder_name,
        "folder": {}
    }

    response = requests.post(
        endpoint,
        headers=headers,
        json=payload
    )

    print(f"\nCreating Folder: {folder_name}")
    print("Status Code:", response.status_code)

    response.raise_for_status()

    return response.json()


def ensure_folder(parent_path, folder_name):

    exists = check_folder_exists(
        parent_path,
        folder_name
    )

    if exists:

        print(
            f"\nFolder Already Exists: "
            f"{folder_name}"
        )

        return

    create_folder(
        parent_path,
        folder_name
    )


def ensure_folder_structure(
    user_email,
    audit_name,
    rcm_id
):

    base_path = "Master Folder/Users"

    # User Folder
    ensure_folder(
        base_path,
        user_email
    )

    # Audit Folder
    ensure_folder(
        f"{base_path}/{user_email}",
        audit_name
    )

    # RCM Folder
    ensure_folder(
        f"{base_path}/{user_email}/{audit_name}",
        rcm_id
    )

    final_path = (
        f"{base_path}/"
        f"{user_email}/"
        f"{audit_name}/"
        f"{rcm_id}"
    )

    print("\nFINAL FOLDER PATH:")
    print(final_path)

    return final_path