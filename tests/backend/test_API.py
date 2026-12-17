
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient


# =====================================
# Project and backend imports
# =====================================

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PYTHON_DIR = PROJECT_ROOT / "python"

sys.path.insert(0, str(PYTHON_DIR))

import Database


# =====================================
# API Integration Tests
# =====================================

class TestMashNoteAPI(unittest.TestCase):

    @classmethod
    def setUpClass(cls):

        # Create an isolated temporary database.
        cls.temp_directory = tempfile.TemporaryDirectory()

        cls.original_db_path = Database.DB_PATH

        Database.DB_PATH = (
            Path(cls.temp_directory.name) / "test_mashnote_api.db"
        )

        # Import main only after redirecting the database path.
        # main.py calls init_db() during import.
        import main

        cls.app = main.app
        cls.client = TestClient(cls.app)

    @classmethod
    def tearDownClass(cls):

        # Restore the original database configuration.
        Database.DB_PATH = cls.original_db_path

        cls.temp_directory.cleanup()

    def setUp(self):

        # Keep every test independent.
        with Database.get_db() as db:
            db.execute("DELETE FROM documents")

    # =====================================
    # Health Check
    # =====================================

    def test_health_endpoint(self):

        response = self.client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "online")
        self.assertEqual(response.json()["application"], "MashNote")

    # =====================================
    # Create Document
    # =====================================

    def test_create_document(self):

        response = self.client.post(
            "/documents",
            json={
                "title": "Integration Test",
                "content": "Testing MashNote API"
            }
        )

        self.assertEqual(response.status_code, 201)

        document = response.json()

        self.assertGreater(document["id"], 0)
        self.assertEqual(document["title"], "Integration Test")
        self.assertEqual(document["content"], "Testing MashNote API")

    # =====================================
    # List Documents
    # =====================================

    def test_list_documents(self):

        self.client.post(
            "/documents",
            json={"title": "Document One", "content": "Content One"}
        )

        self.client.post(
            "/documents",
            json={"title": "Document Two", "content": "Content Two"}
        )

        response = self.client.get("/documents")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 2)

    # =====================================
    # Read Document
    # =====================================

    def test_read_document(self):

        created = self.client.post(
            "/documents",
            json={
                "title": "Read Test",
                "content": "Readable content"
            }
        )

        document_id = created.json()["id"]

        response = self.client.get(
            f"/documents/{document_id}"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["title"], "Read Test")
        self.assertEqual(response.json()["content"], "Readable content")

    def test_read_nonexistent_document(self):

        response = self.client.get("/documents/999999")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "Document not found")

    # =====================================
    # Update Document
    # =====================================

    def test_update_document(self):

        created = self.client.post(
            "/documents",
            json={
                "title": "Original Title",
                "content": "Original Content"
            }
        )

        document_id = created.json()["id"]

        response = self.client.put(
            f"/documents/{document_id}",
            json={"title": "Updated Title"}
        )

        self.assertEqual(response.status_code, 200)

        document = response.json()

        self.assertEqual(document["title"], "Updated Title")

        # Updating the title must preserve the original content.
        self.assertEqual(document["content"], "Original Content")

    def test_update_nonexistent_document(self):

        response = self.client.put(
            "/documents/999999",
            json={"title": "Missing Document"}
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "Document not found")

    # =====================================
    # Delete Document
    # =====================================

    def test_delete_document(self):

        created = self.client.post(
            "/documents",
            json={
                "title": "Delete Test",
                "content": "This document will be deleted"
            }
        )

        document_id = created.json()["id"]

        response = self.client.delete(
            f"/documents/{document_id}"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "deleted")
        self.assertEqual(response.json()["id"], document_id)

        # Confirm the document is no longer accessible.
        read_response = self.client.get(
            f"/documents/{document_id}"
        )

        self.assertEqual(read_response.status_code, 404)

    def test_delete_nonexistent_document(self):

        response = self.client.delete("/documents/999999")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["detail"], "Document not found")

    # =====================================
    # API Validation and Edge Case Tests
    # =====================================

    def test_create_document_with_defaults(self):

        response = self.client.post(
            "/documents",
            json={}
        )

        self.assertEqual(response.status_code, 201)

        document = response.json()

        self.assertEqual(document["title"], "Untitled")
        self.assertEqual(document["content"], "")

    def test_create_document_rejects_invalid_title_type(self):

        response = self.client.post(
            "/documents",
            json={"title": 123}
        )

        self.assertEqual(response.status_code, 422)

    def test_create_document_rejects_invalid_content_type(self):

        response = self.client.post(
            "/documents",
            json={"content": 123}
        )

        self.assertEqual(response.status_code, 422)

    def test_update_document_rejects_invalid_title_type(self):

        created = self.client.post(
            "/documents",
            json={"title": "Original", "content": "Content"}
        )

        document_id = created.json()["id"]

        response = self.client.put(
            f"/documents/{document_id}",
            json={"title": 123}
        )

        self.assertEqual(response.status_code, 422)

    def test_update_document_rejects_invalid_content_type(self):

        created = self.client.post(
            "/documents",
            json={"title": "Original", "content": "Content"}
        )

        document_id = created.json()["id"]

        response = self.client.put(
            f"/documents/{document_id}",
            json={"content": 123}
        )

        self.assertEqual(response.status_code, 422)

    def test_empty_update_preserves_document(self):

        created = self.client.post(
            "/documents",
            json={
                "title": "Original Title",
                "content": "Original Content"
            }
        )

        document_id = created.json()["id"]

        response = self.client.put(
            f"/documents/{document_id}",
            json={}
        )

        self.assertEqual(response.status_code, 200)

        document = response.json()

        self.assertEqual(document["title"], "Original Title")
        self.assertEqual(document["content"], "Original Content")

    def test_null_update_preserves_existing_values(self):

        created = self.client.post(
            "/documents",
            json={
                "title": "Original Title",
                "content": "Original Content"
            }
        )

        document_id = created.json()["id"]

        response = self.client.put(
            f"/documents/{document_id}",
            json={
                "title": None,
                "content": None
            }
        )

        self.assertEqual(response.status_code, 200)

        document = response.json()

        self.assertEqual(document["title"], "Original Title")
        self.assertEqual(document["content"], "Original Content")

    def test_special_characters_preserved_through_api(self):

        special_title = "MashNote বাংলা 🚀 'Quotes' & <Tags>"

        special_content = (
            "Hello পৃথিবী 🌍\n"
            "Line two: \"Testing\" & special characters!\n"
            "Unicode: café, 日本語, العربية"
        )

        created = self.client.post(
            "/documents",
            json={
                "title": special_title,
                "content": special_content
            }
        )

        self.assertEqual(created.status_code, 201)

        document_id = created.json()["id"]

        response = self.client.get(
            f"/documents/{document_id}"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["title"], special_title)
        self.assertEqual(response.json()["content"], special_content)

    def test_database_isolation(self):

        test_database_path = (
            Path(self.temp_directory.name) / "test_mashnote_api.db"
        )

        self.assertEqual(Database.DB_PATH, test_database_path)
        self.assertNotEqual(Database.DB_PATH, self.original_db_path)

        self.assertTrue(test_database_path.exists())


if __name__ == "__main__":
    unittest.main()
