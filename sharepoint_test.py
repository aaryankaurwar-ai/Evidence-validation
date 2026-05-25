import requests
from msal import ConfidentialClientApplication
from dotenv import load_dotenv
import os

# Load environment variables
load_dotenv()

CLIENT_ID = os.getenv("CLIENT_ID")
CLIENT_SECRET = os.getenv("CLIENT_SECRET")
TENANT_ID = os.getenv("TENANT_ID")

AUTHORITY = f"https://login.microsoftonline.com/{TENANT_ID}"

SCOPES = ["https://graph.microsoft.com/.default"]

# Create MSAL app
app = ConfidentialClientApplication(
    CLIENT_ID,
    authority=AUTHORITY,
    client_credential=CLIENT_SECRET
)

# Generate token
token_result = app.acquire_token_for_client(scopes=SCOPES)

if "access_token" not in token_result:
    print("Failed to get token")
    print(token_result)
    exit()

access_token = token_result["access_token"]

headers = {
    "Authorization": f"Bearer {access_token}"
}

# Graph API endpoint
url = "https://graph.microsoft.com/v1.0/sites/dataeaze97.sharepoint.com:/sites/test"

response = requests.get(url, headers=headers)

print("Success : ",response.status_code)
print(response.json())