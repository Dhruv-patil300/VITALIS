import os
import tempfile
import uuid

# Point the API at a throwaway database before the app (and its store) is imported.
os.environ.setdefault("VITALIS_DB", os.path.join(tempfile.gettempdir(), f"vitalis-test-{uuid.uuid4().hex}.db"))
