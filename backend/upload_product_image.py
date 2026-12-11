
import getpass
from pathlib import Path

import requests

BASE_URL = "http://127.0.0.1:8000/api"
PRODUCT_ID = 1

print("TRADEPAMOJA - PRODUCT IMAGE UPLOAD TEST")
print("---------------------------------------")

username = input("Supplier username [demo_supplier]: ").strip()
if not username:
    username = "demo_supplier"

password = getpass.getpass("Supplier password: ")

image_path = Path(input("Full path to product image: ").strip().strip('"'))

if not image_path.is_file():
    print("ERROR: Image file was not found.")
    raise SystemExit(1)

login_response = requests.post(
    f"{BASE_URL}/login/",
    json={
        "username": username,
        "password": password,
    },
    timeout=30,
)

if not login_response.ok:
    print("Login failed:", login_response.status_code)
    print(login_response.text)
    raise SystemExit(1)

access_token = login_response.json().get("access")

if not access_token:
    print("Login response did not contain an access token.")
    raise SystemExit(1)

headers = {
    "Authorization": f"Bearer {access_token}"
}

with image_path.open("rb") as image_file:
    response = requests.patch(
        f"{BASE_URL}/products/{PRODUCT_ID}/",
        headers=headers,
        files={
            "image": (
                image_path.name,
                image_file,
                "application/octet-stream",
            )
        },
        timeout=60,
    )

print("\nUpload response:", response.status_code)

try:
    result = response.json()
except ValueError:
    print(response.text)
    raise SystemExit(1)

if response.ok:
    print("Image upload successful!")
    print("Product:", result.get("name"))
    print("Image URL:", result.get("image"))
else:
    print("Upload failed:")
    print(result)
