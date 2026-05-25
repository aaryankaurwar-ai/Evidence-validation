import requests

from auth.auth_handler import get_access_token
from config.settings import DOMAIN, SITE_NAME


def get_site_id():

    access_token = get_access_token()

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    url = f"https://graph.microsoft.com/v1.0/sites/{DOMAIN}:/sites/{SITE_NAME}"

    response = requests.get(url, headers=headers)

    response.raise_for_status()

    data = response.json()

    return data["id"]