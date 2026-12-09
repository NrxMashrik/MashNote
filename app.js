
/* =====================================
   MashNote 1.0.0 Alpha
   Application Initialization
   ===================================== */

console.log("MashNote 1.0.0 Alpha initialized");

const STORAGE_KEY = "mashnote_documents";



function loadSavedDocuments() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            const parsed = JSON.parse(saved);

            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        }
    } catch (error) {
        console.error("Could not load documents:", error);
    }

    return [
        {
            id: 1,
            title: "Welcome to MashNote",
            content: "Welcome to MashNote!\n\nStart writing your ideas here."
        }
    ];
}

let documents = loadSavedDocuments();

let activeDocumentId = documents[0].id;

let nextDocumentId =
    Math.max(...documents.map(doc => Number(doc.id) || 0)) + 1;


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

function saveDocuments() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(documents)
        );

        saveStatus.textContent = "All changes saved";
    } catch (error) {
        console.error("Saving failed:", error);
        saveStatus.textContent = "Save failed";
    }
}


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

function createDocument() {

    const newDocument = {

        id: nextDocumentId++,

        title: "Untitled",

        content: ""

    };

    documents.push(newDocument);

    activeDocumentId = newDocument.id;

    loadDocument();

    saveDocuments();

    editor.focus();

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

function closeDocument(id) {

    if (documents.length <= 1) return;

    const index = documents.findIndex(
        doc => doc.id === Number(id)
    );

    if (index === -1) return;

    documents.splice(index, 1);

    if (activeDocumentId === Number(id)) {

        const newIndex = Math.min(
            index,
            documents.length - 1
        );

        activeDocumentId = documents[newIndex].id;

    }

    loadDocument();

    saveDocuments();

}


/* =====================================
   11. Update Document
   ===================================== */

function updateDocument() {

    const doc = getActiveDocument();

    if (!doc) return;

    doc.title = documentTitle.value;

    doc.content = editor.value;

    renderTabs();

    renderDocuments();

    updateWordCount();

    saveStatus.textContent = "Saving...";

    saveDocuments();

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
            "http://127.0.0.1:8765/save",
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



loadDocument();

saveDocuments();

console.log("MashNote is ready!");
