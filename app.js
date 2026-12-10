
/* =====================================
   MashNote 1.0.0 Alpha
   Application Initialization
   ===================================== */

console.log("MashNote 1.0.0 Alpha initialized");
const API_BASE_URL = `http://${window.location.hostname}:8000`;




// Documents will be loaded from SQLite
let documents = [];

let activeDocumentId = null;

let nextDocumentId = 1;
const documentSaveTimers = new Map();
const documentSaveQueues = new Map();
const deletingDocuments = new Set();
// =====================================
// Backend API
// =====================================

async function loadDocumentsFromAPI() {

    try {

        const response = await fetch(`${API_BASE_URL}/documents`);

        if (!response.ok) {
            throw new Error("Failed to load documents from backend.");
        }

        documents = await response.json();

        if (documents.length > 0) {

            activeDocumentId = documents[0].id;

            nextDocumentId =
                Math.max(...documents.map(doc => Number(doc.id) || 0)) + 1;

        } else {

            activeDocumentId = null;

        }

        console.log("[MashNote API] Documents loaded:", documents);

        return true;

    } catch (error) {

        console.error("[MashNote API] Loading failed:", error);

        alert("Could not connect to the MashNote backend. Please check that the API server is running.");

        return false;

    }

}
/* =====================================
   2. HTML Element References
   ===================================== */

const editor = document.getElementById("editor");

const documentTitle =
    document.getElementById("documentTitle");

const tabContainer =
    document.getElementById("tabcontainer");

const newTabButton =
    document.getElementById("newNoteBtn");

const documentList =
    document.getElementById("documentList");

const wordCount =
    document.getElementById("wordCount");

const charCount =
    document.getElementById("charCount");

const saveStatus =
    document.getElementById("savestatus");

 const saveButton =
    document.getElementById("saveBtn");
    console.log("MASHNOTE INK TEST 001");

/* =====================================
   2.5 Ink Engine - Tool Definitions
   ===================================== */

const INK_TOOLS = Object.freeze({
    SELECT: "select",
    PEN: "pen",
    PENCIL: "pencil",
    HIGHLIGHTER: "highlighter",
    ERASER: "eraser"
});

// Default active tool
let activeInkTool = INK_TOOLS.SELECT;

console.log("[Ink Debug] Tools:", INK_TOOLS);
console.log("[Ink Debug] Active tool:", activeInkTool);

/* =====================================
   3. Save Documents
   ===================================== */




/* =====================================
   4. Get Active Document
   ===================================== */

function getActiveDocument() {

    return documents.find(
        doc => doc.id === activeDocumentId
    );

}


/* =====================================
   5. Render Document Tabs
   ===================================== */

function renderTabs() {

    tabContainer.innerHTML = "";

    documents.forEach(doc => {

        const tab = document.createElement("div");

        tab.className = "document-tab";

        if (doc.id === activeDocumentId) {
            tab.classList.add("active");
        }

        tab.dataset.id = doc.id;

        const title = document.createElement("span");

        title.textContent = doc.title || "Untitled";

        tab.appendChild(title);

        if (documents.length > 1) {

            const close = document.createElement("span");

            close.className = "tab-close";

            close.textContent = "×";

            close.title = "Close document";

            tab.appendChild(close);

        }

        tabContainer.appendChild(tab);

    });

}


/* =====================================
   6. Render Sidebar Documents
   ===================================== */

function renderDocuments() {

    documentList.innerHTML = "";

    documents.forEach(doc => {

        const item = document.createElement("div");

        item.className = "document-item";

        item.dataset.id = doc.id;

        item.textContent = doc.title || "Untitled";

        if (doc.id === activeDocumentId) {
            item.classList.add("active");
        }

        documentList.appendChild(item);

    });

}


/* =====================================
   7. Load Active Document
   ===================================== */

function loadDocument() {

    const doc = getActiveDocument();

    if (!doc) return;

    editor.value = doc.content || "";

    documentTitle.value = doc.title || "";

    updateWordCount();

    renderTabs();

    renderDocuments();

}


/* =====================================
   8. Create New Document
   ===================================== */

async function createDocument() {

    try {

        const response = await fetch(`${API_BASE_URL}/documents`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                title: "Untitled",
                content: ""
            })
        });

        if (!response.ok) {
            throw new Error("Failed to create document.");
        }

        const newDocument = await response.json();

        documents.unshift(newDocument);

        activeDocumentId = newDocument.id;

        loadDocument();

        editor.focus();

        console.log("[MashNote API] Document created:", newDocument);

    } catch (error) {

        console.error("[MashNote API] Creation failed:", error);

        alert("Could not create document. Please check the backend.");

    }

}

/* =====================================
   9. Switch Documents
   ===================================== */

function switchDocument(id) {

    activeDocumentId = Number(id);

    loadDocument();

}


/* =====================================
   10. Close Documents
   ===================================== */



/* =====================================
   10. Close Documents
   ===================================== */

async function closeDocument(id) {

    if (documents.length <= 1) return;

    const documentId = Number(id);

    const index = documents.findIndex(
        doc => doc.id === documentId
    );

    if (index === -1) return;

    // Prevent duplicate deletion requests
    if (deletingDocuments.has(documentId)) return;

    deletingDocuments.add(documentId);

    try {

        // Cancel pending autosave timer
        if (documentSaveTimers.has(documentId)) {

            clearTimeout(
                documentSaveTimers.get(documentId)
            );

            documentSaveTimers.delete(documentId);
        }

        // Wait for any existing save operation
        const pendingSave =
            documentSaveQueues.get(documentId);

        if (pendingSave) {

            try {
                await pendingSave;
            } catch (error) {
                console.warn(
                    "[MashNote API] Previous save failed. Retrying before deletion:",
                    error
                );
            }
        }

        // Force final save before deletion
        await queueDocumentSave(documentId, true);

        // Delete document from SQLite
        const response = await fetch(
            `${API_BASE_URL}/documents/${documentId}`,
            {
                method: "DELETE"
            }
        );

        if (!response.ok) {
            throw new Error("Failed to delete document.");
        }

        // Remove document from frontend
        const currentIndex = documents.findIndex(
            doc => doc.id === documentId
        );

        if (currentIndex !== -1) {
            documents.splice(currentIndex, 1);
        }

        // Remove document-related tracking
        documentSaveTimers.delete(documentId);
        documentSaveQueues.delete(documentId);

        // Update active document
        if (activeDocumentId === documentId) {

            const newIndex = Math.min(
                currentIndex === -1 ? index : currentIndex,
                documents.length - 1
            );

            activeDocumentId = documents[newIndex].id;
        }

        loadDocument();

        console.log(
            "[MashNote API] Document deleted:",
            documentId
        );

    } catch (error) {

        console.error(
            "[MashNote API] Deletion failed:",
            error
        );

        alert("Could not delete document. Please try again.");

    } finally {

        // Always release deletion lock
        deletingDocuments.delete(documentId);

        // Restore autosave if deletion failed
        if (
            documents.some(doc => doc.id === documentId)
        ) {

            queueDocumentSave(documentId).catch(error => {
                console.error(
                    "[MashNote API] Autosave recovery failed:",
                    error
                );
            });
        }
    }
}


/* =====================================
   11. Update Document
   ===================================== */
function updateDocument() {

    const doc = getActiveDocument();

    if (!doc) return;

    if (deletingDocuments.has(doc.id)) return;

    doc.title = documentTitle.value;
    doc.content = editor.value;

    renderTabs();
    renderDocuments();
    updateWordCount();

    saveStatus.textContent = "Saving...";

    if (documentSaveTimers.has(doc.id)) {
        clearTimeout(documentSaveTimers.get(doc.id));
    }

    const timer = setTimeout(() => {

        if (documentSaveTimers.get(doc.id) === timer) {
            documentSaveTimers.delete(doc.id);
        }

        queueDocumentSave(doc.id);

    }, 700);

    documentSaveTimers.set(doc.id, timer);

}




async function queueDocumentSave(documentId, allowDuringDeletion = false) {

    if (
        deletingDocuments.has(documentId) &&
        !allowDuringDeletion
    ) {
        return;
    }

    const previousSave =
        documentSaveQueues.get(documentId) || Promise.resolve();

    const nextSave = previousSave
        .catch(error => {
            console.warn(
                "[MashNote API] Previous save failed; retrying:",
                error
            );
        })
        .then(async () => {

            const doc = documents.find(
                item => item.id === documentId
            );

            if (!doc) {
                throw new Error("Document not found.");
            }

            const response = await fetch(
                `${API_BASE_URL}/documents/${documentId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title: doc.title,
                        content: doc.content
                    })
                }
            );

            if (!response.ok) {
                throw new Error("Failed to save document.");
            }

            console.log(
                "[MashNote API] Document saved:",
                documentId
            );
        });

    documentSaveQueues.set(documentId, nextSave);

    try {

        await nextSave;

        if (activeDocumentId === documentId) {
            saveStatus.textContent = "All changes saved";
        }

    } catch (error) {

        console.error("[MashNote API] Save failed:", error);

        if (activeDocumentId === documentId) {
            saveStatus.textContent = "Save failed";
        }

        throw error;

    } finally {

        if (documentSaveQueues.get(documentId) === nextSave) {
            documentSaveQueues.delete(documentId);
        }
    }
}



/* =====================================
   12. Word and Character Count
   ===================================== */

function updateWordCount() {

    const text = editor.value.trim();

    const words = text
        ? text.split(/\s+/).length
        : 0;

    const characters = editor.value.length;

    wordCount.textContent =
        `Word Count: ${words}`;

    charCount.textContent =
        `Character Count: ${characters}`;

}

/* =====================================
   12.5 Save Document to Windows
   ===================================== */

async function saveToFile() {

    const doc = getActiveDocument();

    if (!doc) return;

    saveStatus.textContent = "Opening Save Dialog...";

    try {

        const response = await fetch(
            `${API_BASE_URL}/save`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    title: doc.title || "Untitled",
                    content: doc.content || ""
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Save failed");
        }

        if (result.status === "success") {
            saveStatus.textContent = "Saved to PC";
        } else if (result.status === "cancelled") {
            saveStatus.textContent = "Save cancelled";
        }

    } catch (error) {

        console.error("File saving failed:", error);

        saveStatus.textContent = "File save failed";

    }
}



/* =====================================
   13. Event Listeners
   ===================================== */

// Create a new document

newTabButton.addEventListener(
    "click",
    createDocument
);


// Update editor content

editor.addEventListener(
    "input",
    updateDocument
);


// Update document title

documentTitle.addEventListener(
    "input",
    updateDocument
);

saveButton.addEventListener(
    "click",
    saveToFile
);


// Handle document tabs

tabContainer.addEventListener("click", event => {

    const tab = event.target.closest(".document-tab");

    if (!tab) return;

    const id = Number(tab.dataset.id);

    if (event.target.classList.contains("tab-close")) {

        closeDocument(id);

    } else {

        switchDocument(id);

    }

});


// Handle sidebar document selection

documentList.addEventListener("click", event => {

    const item = event.target.closest(".document-item");

    if (!item) return;

    switchDocument(item.dataset.id);

});



// =====================================
// Application Startup
// =====================================

async function initializeApp() {

    const loaded = await loadDocumentsFromAPI();

    if (!loaded) {
        console.error("[MashNote] Backend unavailable. Startup stopped.");
        return;
    }

    if (documents.length > 0) {
        loadDocument();
    } else {
        console.log("[MashNote] Database empty. Creating first document.");
        await createDocument();
    }

    console.log("MashNote is ready!");
}

initializeApp();
