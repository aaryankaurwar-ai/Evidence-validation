from msal import ConfidentialClientApplication
from config.settings import (
    CLIENT_ID,
    CLIENT_SECRET,
    AUTHORITY,
    SCOPES
)

def get_access_token():

    app = ConfidentialClientApplication(
        CLIENT_ID,
        authority=AUTHORITY,
        client_credential=CLIENT_SECRET
    )

    result = app.acquire_token_for_client(
        scopes=SCOPES
    )

    if "access_token" not in result:
        raise Exception(f"Token Error: {result}")

    return result["access_token"]