
import sys
import tempfile
import unittest
from pathlib import Path

# Make the existing Python backend importable.
PROJECT_ROOT = Path(__file__).resolve().parents[2]
PYTHON_DIR = PROJECT_ROOT / "python"

sys.path.insert(0, str(PYTHON_DIR))

import Database


class TestDatabaseTransactions(unittest.TestCase):

    def setUp(self):
        self.temp_directory = tempfile.TemporaryDirectory()

        self.original_db_path = Database.DB_PATH

        Database.DB_PATH = (
            Path(self.temp_directory.name) / "test_mashnote.db"
        )

        Database.init_db()

    def tearDown(self):
        Database.DB_PATH = self.original_db_path
        self.temp_directory.cleanup()

    def test_database_initialization(self):

        with Database.get_db() as db:
            result = db.execute("""
                SELECT name
                FROM sqlite_master
                WHERE type = 'table'
                AND name = 'documents'
            """).fetchone()

        self.assertIsNotNone(result)

    def test_successful_transaction_commits(self):

        with Database.get_db() as db:
            db.execute("""
                INSERT INTO documents (title, content)
                VALUES (?, ?)
            """, ("Test Document", "Persistent content"))

        with Database.get_db() as db:
            result = db.execute("""
                SELECT title, content
                FROM documents
            """).fetchone()

        self.assertEqual(result["title"], "Test Document")
        self.assertEqual(result["content"], "Persistent content")

    def test_failed_transaction_rolls_back(self):

        with self.assertRaises(RuntimeError):

            with Database.get_db() as db:
                db.execute("""
                    INSERT INTO documents (title, content)
                    VALUES (?, ?)
                """, ("Rollback Test", "Must not persist"))

                raise RuntimeError("Simulated transaction failure")

        with Database.get_db() as db:
            result = db.execute("""
                SELECT COUNT(*)
                FROM documents
            """).fetchone()[0]

        self.assertEqual(result, 0)

    def test_sql_special_characters_are_stored_safely(self):

        title = "MashNote'; DROP TABLE documents; --"

        with Database.get_db() as db:
            db.execute("""
                INSERT INTO documents (title, content)
                VALUES (?, ?)
            """, (title, "Safe content"))

        with Database.get_db() as db:
            result = db.execute("""
                SELECT title
                FROM documents
            """).fetchone()

        self.assertEqual(result["title"], title)


if __name__ == "__main__":
    unittest.main()
