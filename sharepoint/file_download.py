import requests
import os


def download_from_sharepoint_url(download_url, output_name):

    response = requests.get(download_url)

    response.raise_for_status()

    temp_path = os.path.join("temp", output_name)

    with open(temp_path, "wb") as f:
        f.write(response.content)

    print(f"Downloaded: {output_name}")

    return temp_path