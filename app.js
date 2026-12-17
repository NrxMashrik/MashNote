


/* MashNote | Infinite Whiteboard Foundation 0.1
   Documents: FastAPI + SQLite
   Whiteboard: Single continuous session-only canvas
   Persistence: Whiteboard persistence is a later milestone.
*/

console.log("MashNote workspace initialized");

const API_BASE_URL = `http://${window.location.hostname}:8000`;

/* =========================================================
   APPLICATION STATE
========================================================= */

let documents = [];
let activeDocumentId = null;
let nextDocumentId = 1;
let activeView = "whiteboard";

const openDocumentIds = new Set();
const documentSaveTimers = new Map();
const documentSaveQueues = new Map();
const deletingDocuments = new Set();

const $ = id => document.getElementById(id);

const whiteboardView = $("whiteboardView");
const documentsView = $("documentsView");
const navButtons = [...document.querySelectorAll("[data-view]")];

const libraryHeading = $("libraryHeading");
const newNoteButton = $("newNoteBtn");
const documentList = $("documentList");

const editor = $("editor");
const documentTitle = $("documentTitle");
const tabContainer = $("tabcontainer");

const wordCount = $("wordCount");
const charCount = $("charCount");

const saveStatus = $("savestatus");
const saveButton = $("saveBtn");
const deleteButton = $("deleteDocumentBtn");

/* =========================================================
   DOCUMENT API
========================================================= */

async function loadDocumentsFromAPI() {
  try {
    const response = await fetch(`${API_BASE_URL}/documents`);

    if (!response.ok) {
      throw new Error("Failed to load documents.");
    }

    documents = await response.json();

    if (documents.length) {
      activeDocumentId = Number(documents[0].id);

      nextDocumentId =
        Math.max(...documents.map(doc => Number(doc.id) || 0)) + 1;

      openDocumentIds.add(activeDocumentId);
    } else {
      activeDocumentId = null;
    }

    return true;

  } catch (error) {
    console.error("[MashNote API] Loading failed:", error);

    alert(
      "Could not connect to the MashNote backend. " +
      "Check that the API server is running."
    );

    return false;
  }
}

function getActiveDocument() {
  return documents.find(
    doc => Number(doc.id) === Number(activeDocumentId)
  ) || null;
}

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

    const doc = await response.json();

    documents.unshift(doc);

    activeDocumentId = Number(doc.id);
    openDocumentIds.add(Number(doc.id));

    setActiveView("documents");

    renderLibrary();
    renderTabs();
    loadActiveDocument();

    editor.focus();

  } catch (error) {
    console.error("[MashNote API] Creation failed:", error);
    alert("Could not create the document. Please check the backend.");
  }
}

function switchDocument(id) {
  const documentId = Number(id);

  if (!documents.some(doc => Number(doc.id) === documentId)) {
    return;
  }

  openDocumentIds.add(documentId);
  activeDocumentId = documentId;

  setActiveView("documents");
  renderTabs();
  loadActiveDocument();
}

function renderLibrary() {
  documentList.innerHTML = "";

  libraryHeading.textContent = "YOUR DOCUMENTS";

  if (!documents.length) {
    const empty = document.createElement("div");

    empty.className = "library-empty";
    empty.textContent = "Your documents will appear here.";

    documentList.appendChild(empty);
    return;
  }

  documents.forEach(doc => {
    const item = document.createElement("button");

    item.type = "button";
    item.className = "document-item";
    item.dataset.id = doc.id;
    item.textContent = doc.title || "Untitled";

    if (
      Number(doc.id) === Number(activeDocumentId) &&
      activeView === "documents"
    ) {
      item.classList.add("active");
    }

    documentList.appendChild(item);
  });
}

function renderTabs() {
  tabContainer.innerHTML = "";

  const openDocs = documents.filter(
    doc => openDocumentIds.has(Number(doc.id))
  );

  openDocs.forEach(doc => {
    const tab = document.createElement("div");

    tab.className = "document-tab";
    tab.dataset.id = doc.id;

    if (Number(doc.id) === Number(activeDocumentId)) {
      tab.classList.add("active");
    }

    const title = document.createElement("span");

    title.textContent = doc.title || "Untitled";
    tab.appendChild(title);

    const close = document.createElement("button");

    close.type = "button";
    close.className = "tab-close";
    close.textContent = "×";
    close.title = "Close tab (keeps the document)";
    close.setAttribute(
      "aria-label",
      `Close ${doc.title || "Untitled"} tab`
    );

    tab.appendChild(close);
    tabContainer.appendChild(tab);
  });
}

function loadActiveDocument() {
  const doc = getActiveDocument();

  if (!doc) {
    documentTitle.value = "";
    editor.value = "";

    documentTitle.disabled = true;
    editor.disabled = true;

    saveButton.disabled = true;
    deleteButton.disabled = true;

    updateWordCount();

    saveStatus.textContent = "No document open";

    renderTabs();
    renderLibrary();

    return;
  }

  documentTitle.disabled = false;
  editor.disabled = false;

  saveButton.disabled = false;
  deleteButton.disabled = false;

  documentTitle.value = doc.title || "";
  editor.value = doc.content || "";

  saveStatus.textContent = "Ready";

  updateWordCount();
  renderTabs();
  renderLibrary();
}

/* =========================================================
   DOCUMENT AUTOSAVE
========================================================= */

function updateDocument() {
  const doc = getActiveDocument();

  if (!doc || deletingDocuments.has(Number(doc.id))) {
    return;
  }

  doc.title = documentTitle.value;
  doc.content = editor.value;

  renderTabs();
  renderLibrary();
  updateWordCount();

  saveStatus.textContent = "Saving…";

  const id = Number(doc.id);

  if (documentSaveTimers.has(id)) {
    clearTimeout(documentSaveTimers.get(id));
  }

  const timer = setTimeout(() => {
    if (documentSaveTimers.get(id) === timer) {
      documentSaveTimers.delete(id);
    }

    queueDocumentSave(id).catch(() => {});
  }, 700);

  documentSaveTimers.set(id, timer);
}

async function queueDocumentSave(
  documentId,
  allowDuringDeletion = false
) {
  if (
    deletingDocuments.has(documentId) &&
    !allowDuringDeletion
  ) {
    return;
  }

  const previous =
    documentSaveQueues.get(documentId) || Promise.resolve();

  const next = previous.catch(() => {}).then(async () => {
    const doc = documents.find(
      item => Number(item.id) === Number(documentId)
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
  });

  documentSaveQueues.set(documentId, next);

  try {
    await next;

    if (Number(activeDocumentId) === Number(documentId)) {
      saveStatus.textContent = "All changes saved";
    }

  } catch (error) {
    console.error("[MashNote API] Save failed:", error);

    if (Number(activeDocumentId) === Number(documentId)) {
      saveStatus.textContent = "Save failed";
    }

    throw error;

  } finally {
    if (documentSaveQueues.get(documentId) === next) {
      documentSaveQueues.delete(documentId);
    }
  }
}

/* Closing a tab never deletes its document. */

async function closeDocumentTab(id) {
  const documentId = Number(id);

  if (!openDocumentIds.has(documentId)) {
    return;
  }

  const timer = documentSaveTimers.get(documentId);

  if (timer) {
    clearTimeout(timer);
    documentSaveTimers.delete(documentId);

    try {
      await queueDocumentSave(documentId);
    } catch (error) {
      alert(
        "The document could not be saved, " +
        "so its tab was kept open."
      );
      return;
    }

  } else {
    const pending = documentSaveQueues.get(documentId);

    if (pending) {
      try {
        await pending;
      } catch {
        alert(
          "The document could not be saved, " +
          "so its tab was kept open."
        );
        return;
      }
    }
  }

  openDocumentIds.delete(documentId);

  if (Number(activeDocumentId) === documentId) {
    const remaining = documents.find(
      doc => openDocumentIds.has(Number(doc.id))
    );

    activeDocumentId = remaining
      ? Number(remaining.id)
      : null;
  }

  renderTabs();
  loadActiveDocument();
}

/* Permanent deletion is separate from closing a tab. */

async function deleteActiveDocument() {
  const doc = getActiveDocument();

  if (!doc) return;

  const id = Number(doc.id);

  if (deletingDocuments.has(id)) return;

  const confirmed = window.confirm(
    `Permanently delete "${doc.title || "Untitled"}"? ` +
    "This cannot be undone."
  );

  if (!confirmed) return;

  deletingDocuments.add(id);
  deleteButton.disabled = true;

  try {
    const timer = documentSaveTimers.get(id);

    if (timer) {
      clearTimeout(timer);
      documentSaveTimers.delete(id);

      await queueDocumentSave(id, true);

    } else {
      const pending = documentSaveQueues.get(id);

      if (pending) {
        await pending;
      }
    }

    const response = await fetch(
      `${API_BASE_URL}/documents/${id}`,
      { method: "DELETE" }
    );

    if (!response.ok) {
      throw new Error("Delete request failed.");
    }

    documents = documents.filter(
      item => Number(item.id) !== id
    );

    openDocumentIds.delete(id);
    documentSaveTimers.delete(id);
    documentSaveQueues.delete(id);

    const next =
      documents.find(
        item => openDocumentIds.has(Number(item.id))
      ) ||
      documents[0] ||
      null;

    activeDocumentId = next ? Number(next.id) : null;

    if (next) {
      openDocumentIds.add(Number(next.id));
    }

    renderLibrary();
    renderTabs();
    loadActiveDocument();

    if (!documents.length) {
      await createDocument();
    }

  } catch (error) {
    console.error("[MashNote API] Delete failed:", error);

    alert("Could not delete this document. Please try again.");

  } finally {
    deletingDocuments.delete(id);
    deleteButton.disabled = !getActiveDocument();
  }
}

async function saveToFile() {
  const doc = getActiveDocument();

  if (!doc) return;

  saveStatus.textContent = "Opening save dialog…";

  try {
    const response = await fetch(`${API_BASE_URL}/save`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        title: doc.title || "Untitled",
        content: doc.content || ""
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Save failed");
    }

    saveStatus.textContent =
      result.status === "success"
        ? "Saved to PC"
        : result.status === "cancelled"
          ? "Save cancelled"
          : "Ready";

  } catch (error) {
    console.error("[MashNote] File export failed:", error);
    saveStatus.textContent = "File save failed";
  }
}

function updateWordCount() {
  const value = editor.value || "";
  const trimmed = value.trim();

  const words = trimmed
    ? trimmed.split(/\s+/).length
    : 0;

  wordCount.textContent = `Word Count: ${words}`;
  charCount.textContent = `Character Count: ${value.length}`;
}

/* =========================================================
   WORKSPACE NAVIGATION
========================================================= */

function setActiveView(view) {
  activeView =
    view === "documents"
      ? "documents"
      : "whiteboard";

  whiteboardView.hidden = activeView !== "whiteboard";
  documentsView.hidden = activeView !== "documents";

  navButtons.forEach(button => {
    const active = button.dataset.view === activeView;

    button.classList.toggle("active", active);

    button.setAttribute(
      "aria-current",
      active ? "page" : "false"
    );
  });

  renderLibrary();
}

navButtons.forEach(button => {
  button.addEventListener("click", () => {
    setActiveView(button.dataset.view);
  });
});

newNoteButton.addEventListener("click", createDocument);

documentList.addEventListener("click", event => {
  const item = event.target.closest(".document-item");

  if (item) {
    switchDocument(item.dataset.id);
  }
});

tabContainer.addEventListener("click", event => {
  const tab = event.target.closest(".document-tab");

  if (!tab) return;

  const id = Number(tab.dataset.id);

  if (event.target.closest(".tab-close")) {
    closeDocumentTab(id);
  } else {
    switchDocument(id);
  }
});

editor.addEventListener("input", updateDocument);
documentTitle.addEventListener("input", updateDocument);

saveButton.addEventListener("click", saveToFile);
deleteButton.addEventListener("click", deleteActiveDocument);


/* =========================================================
   INFINITE WHITEBOARD
========================================================= */

/*
  One continuous world.

  World coordinates are independent of camera zoom.
  The viewport controls navigation.
  The world contains one canvas instead of multiple pages.

  Current world dimensions:
  6000 × 4000 world units.

  This is the first camera foundation, not yet an
  unbounded or persistent canvas.
*/

const boardStage = $("boardStage");
const boardWorld = $("boardPages");
const boardViewport = $("boardViewport");

const boardColor = $("boardColor");
const boardThickness = $("boardThickness");
const boardHint = $("boardHint");

const boardCoordinates = $("boardCoordinates");

const BOARD_WIDTH = 6000;
const BOARD_HEIGHT = 4000;

const BOARD_BACKGROUND = "#fffdf8";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2;
const ZOOM_STEP = 0.1;

const INK_TOOLS = Object.freeze({
  SELECT: "select",
  PEN: "pen",
  HIGHLIGHTER: "highlighter",
  ERASER: "eraser",
  TEXT: "text",
  STICKY: "sticky",
  SHAPE: "shape"
});

let activeInkTool = INK_TOOLS.SELECT;

let boardZoom = 1;

let boardCanvas = null;
let boardContext = null;

let drawing = null;
let isPanning = false;
let panStart = null;

let spacePressed = false;
let hasBoardInk = false;


/* =========================================================
   BOARD INITIALIZATION
========================================================= */

function initializeBoard() {
  boardWorld.innerHTML = "";

  boardStage.style.position = "relative";
  boardStage.style.width = `${BOARD_WIDTH}px`;
  boardStage.style.height = `${BOARD_HEIGHT}px`;

  boardWorld.style.width = `${BOARD_WIDTH}px`;
  boardWorld.style.height = `${BOARD_HEIGHT}px`;
  boardWorld.style.transformOrigin = "top left";
  boardWorld.style.transform = "scale(1)";

  boardCanvas = document.createElement("canvas");

  boardCanvas.id = "boardCanvas";
  boardCanvas.className = "board-canvas";

  boardCanvas.setAttribute(
    "aria-label",
    "Infinite whiteboard drawing surface"
  );

  boardCanvas.style.display = "block";
  boardCanvas.style.width = `${BOARD_WIDTH}px`;
  boardCanvas.style.height = `${BOARD_HEIGHT}px`;
  boardCanvas.style.touchAction = "none";

  boardWorld.appendChild(boardCanvas);

  resizeBoardCanvas();

  boardContext = boardCanvas.getContext("2d", {
    willReadFrequently: false
  });

  boardContext.fillStyle = BOARD_BACKGROUND;
  boardContext.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);

  boardContext.lineCap = "round";
  boardContext.lineJoin = "round";

  attachBoardDrawing();

  updateBoardStageSize();
  updateZoomLabel();

  requestAnimationFrame(centerBoard);
}

function resizeBoardCanvas() {
  if (!boardCanvas) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  boardCanvas.width = Math.round(BOARD_WIDTH * dpr);
  boardCanvas.height = Math.round(BOARD_HEIGHT * dpr);

  const ctx = boardCanvas.getContext("2d");

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
}

function updateBoardStageSize() {
  boardStage.style.width = `${BOARD_WIDTH * boardZoom}px`;
  boardStage.style.height = `${BOARD_HEIGHT * boardZoom}px`;

  boardWorld.style.transform = `scale(${boardZoom})`;
}

function centerBoard() {
  boardViewport.scrollLeft =
    (BOARD_WIDTH * boardZoom - boardViewport.clientWidth) / 2;

  boardViewport.scrollTop =
    (BOARD_HEIGHT * boardZoom - boardViewport.clientHeight) / 2;

  updateBoardCoordinates();
}


/* =========================================================
   ZOOM / CAMERA
========================================================= */

function updateZoomLabel() {
  const zoomLabel = $("zoomLevel");

  if (zoomLabel) {
    zoomLabel.textContent = `${Math.round(boardZoom * 100)}%`;
  }
}

function updateBoardCoordinates(point = null) {
  if (!boardCoordinates) return;

  if (!point) {
    const x = Math.round(boardViewport.scrollLeft / boardZoom);
    const y = Math.round(boardViewport.scrollTop / boardZoom);

    boardCoordinates.textContent = `X: ${x} · Y: ${y}`;
    return;
  }

  boardCoordinates.textContent =
    `X: ${Math.round(point.x)} · Y: ${Math.round(point.y)}`;
}

function setBoardZoom(nextZoom, clientX = null, clientY = null) {
  const next = Math.min(
    MAX_ZOOM,
    Math.max(MIN_ZOOM, nextZoom)
  );

  if (Math.abs(next - boardZoom) < 0.001) return;

  const viewportRect = boardViewport.getBoundingClientRect();

  const anchorX =
    clientX === null
      ? boardViewport.clientWidth / 2
      : clientX - viewportRect.left;

  const anchorY =
    clientY === null
      ? boardViewport.clientHeight / 2
      : clientY - viewportRect.top;

  const worldX =
    (boardViewport.scrollLeft + anchorX) / boardZoom;

  const worldY =
    (boardViewport.scrollTop + anchorY) / boardZoom;

  boardZoom = next;

  updateBoardStageSize();
  updateZoomLabel();

  boardViewport.scrollLeft =
    worldX * boardZoom - anchorX;

  boardViewport.scrollTop =
    worldY * boardZoom - anchorY;

  updateBoardCoordinates();
}

$("zoomInBtn").addEventListener("click", () => {
  setBoardZoom(boardZoom + ZOOM_STEP);
});

$("zoomOutBtn").addEventListener("click", () => {
  setBoardZoom(boardZoom - ZOOM_STEP);
});

$("zoomResetBtn").addEventListener("click", () => {
  setBoardZoom(1);
  centerBoard();
});

$("zoomFitBtn").addEventListener("click", () => {
  const availableWidth = Math.max(
    200,
    boardViewport.clientWidth - 60
  );

  const availableHeight = Math.max(
    200,
    boardViewport.clientHeight - 60
  );

  const fitZoom = Math.min(
    1,
    availableWidth / BOARD_WIDTH,
    availableHeight / BOARD_HEIGHT
  );

  setBoardZoom(fitZoom);
  centerBoard();
});

boardViewport.addEventListener("wheel", event => {
  if (!event.ctrlKey && !event.metaKey) return;

  event.preventDefault();

  const direction = event.deltaY < 0 ? 1 : -1;

  setBoardZoom(
    boardZoom + direction * 0.08,
    event.clientX,
    event.clientY
  );
}, { passive: false });

boardViewport.addEventListener("scroll", () => {
  updateBoardCoordinates();
});


/* =========================================================
   TOOL SELECTION
========================================================= */

function setActiveBoardTool(tool) {
  if (!Object.values(INK_TOOLS).includes(tool)) {
    return;
  }

  activeInkTool = tool;

  document.querySelectorAll("[data-board-tool]").forEach(button => {
    const selected = button.dataset.boardTool === tool;

    button.classList.toggle("selected", selected);

    button.setAttribute(
      "aria-pressed",
      String(selected)
    );
  });

  if (boardCanvas) {
    boardCanvas.style.cursor =
      tool === INK_TOOLS.SELECT
        ? "grab"
        : tool === INK_TOOLS.TEXT
          ? "text"
          : "crosshair";
  }
}

document.querySelectorAll("[data-board-tool]").forEach(button => {
  button.addEventListener("click", () => {
    setActiveBoardTool(button.dataset.boardTool);
  });
});


/* =========================================================
   WORLD COORDINATES
========================================================= */

function getWorldPoint(event) {
  const rect = boardCanvas.getBoundingClientRect();

  return {
    x: (event.clientX - rect.left) / boardZoom,
    y: (event.clientY - rect.top) / boardZoom
  };
}

function clampWorldPoint(point) {
  return {
    x: Math.max(0, Math.min(BOARD_WIDTH, point.x)),
    y: Math.max(0, Math.min(BOARD_HEIGHT, point.y))
  };
}

function getCurrentInkWidth() {
  const width = Number(boardThickness.value) || 3;

  return activeInkTool === INK_TOOLS.HIGHLIGHTER
    ? width * 3
    : width;
}


/* =========================================================
   DRAWING ENGINE
========================================================= */

function beginDrawing(event) {
  const point = clampWorldPoint(getWorldPoint(event));

  drawing = {
    pointerId: event.pointerId,
    startPoint: point,
    lastPoint: point,
    tool: activeInkTool,
    color: boardColor.value,
    width: getCurrentInkWidth()
  };

  boardCanvas.setPointerCapture(event.pointerId);

  boardHint.hidden = true;

  if (
    activeInkTool === INK_TOOLS.TEXT ||
    activeInkTool === INK_TOOLS.STICKY
  ) {
    finishSpecialTool(point);
    drawing = null;
    return;
  }

  if (activeInkTool === INK_TOOLS.SHAPE) {
    return;
  }

  drawSegment(point, point);
}


function drawSegment(from, to) {
  if (!drawing || !boardContext) return;

  const ctx = boardContext;

  ctx.save();

  ctx.globalCompositeOperation = "source-over";

  if (drawing.tool === INK_TOOLS.ERASER) {
    ctx.strokeStyle = BOARD_BACKGROUND;
  } else {
    ctx.strokeStyle =
      drawing.tool === INK_TOOLS.HIGHLIGHTER
        ? drawing.color + "66"
        : drawing.color;
  }

  ctx.lineWidth = drawing.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();

  ctx.restore();

  hasBoardInk = true;
}


function continueDrawing(event) {
  if (!drawing || drawing.pointerId !== event.pointerId) {
    return;
  }

  const point = clampWorldPoint(getWorldPoint(event));

  if (drawing.tool === INK_TOOLS.SHAPE) {
    drawing.currentPoint = point;
    return;
  }

  drawSegment(drawing.lastPoint, point);

  drawing.lastPoint = point;
}

function finishDrawing(event) {
  if (!drawing || drawing.pointerId !== event.pointerId) {
    return;
  }

  if (drawing.tool === INK_TOOLS.SHAPE) {
    const endPoint = clampWorldPoint(getWorldPoint(event));

    drawRectangle(
      drawing.startPoint,
      endPoint,
      drawing.color,
      drawing.width
    );
  }

  drawing = null;
}

function drawRectangle(start, end, color, width) {
  const ctx = boardContext;

  ctx.save();

  ctx.strokeStyle = color;
  ctx.lineWidth = width;

  ctx.strokeRect(
    start.x,
    start.y,
    end.x - start.x,
    end.y - start.y
  );

  ctx.restore();

  hasBoardInk = true;
}


/* =========================================================
   TEXT AND STICKY NOTES
========================================================= */

function finishSpecialTool(point) {
  if (activeInkTool === INK_TOOLS.TEXT) {
    const value = window.prompt("Enter your text:");

    if (!value || !value.trim()) return;

    boardContext.save();

    boardContext.fillStyle = boardColor.value;
    boardContext.font = "22px Arial";
    boardContext.textBaseline = "top";

    boardContext.fillText(
      value.trim(),
      point.x,
      point.y
    );

    boardContext.restore();

    hasBoardInk = true;
  }

  if (activeInkTool === INK_TOOLS.STICKY) {
    const value = window.prompt("Write your sticky note:");

    if (!value || !value.trim()) return;

    const width = 220;
    const height = 150;

    boardContext.save();

    boardContext.fillStyle = "#fff0b8";
    boardContext.fillRect(
      point.x,
      point.y,
      width,
      height
    );

    boardContext.strokeStyle = "#e6d28d";
    boardContext.lineWidth = 1;

    boardContext.strokeRect(
      point.x,
      point.y,
      width,
      height
    );

    boardContext.fillStyle = "#554b40";
    boardContext.font = "16px Arial";
    boardContext.textBaseline = "top";

    const words = value.trim().split(/\s+/);
    const lines = [];
    let line = "";

    words.forEach(word => {
      const test = line ? `${line} ${word}` : word;

      if (boardContext.measureText(test).width > width - 24) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });

    if (line) lines.push(line);

    lines.forEach((text, index) => {
      boardContext.fillText(
        text,
        point.x + 12,
        point.y + 14 + index * 22
      );
    });

    boardContext.restore();

    hasBoardInk = true;
  }
}


/* =========================================================
   POINTER EVENTS
========================================================= */

function attachBoardDrawing() {
  boardCanvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;

    if (activeInkTool === INK_TOOLS.SELECT) {
      return;
    }

    event.preventDefault();

    beginDrawing(event);
  });

  boardCanvas.addEventListener("pointermove", event => {
    if (!drawing) return;

    const point = getWorldPoint(event);

    updateBoardCoordinates(point);

    continueDrawing(event);
  });

  boardCanvas.addEventListener("pointerup", finishDrawing);
  boardCanvas.addEventListener("pointercancel", event => {
    if (drawing?.pointerId === event.pointerId) {
      drawing = null;
    }
  });

  boardCanvas.addEventListener("lostpointercapture", event => {
    if (drawing?.pointerId === event.pointerId) {
      drawing = null;
    }
  });
}


/* =========================================================
   CAMERA PANNING
========================================================= */

boardViewport.addEventListener("pointerdown", event => {
  const middleMouse = event.button === 1;
  const spacePan = spacePressed && event.button === 0;

  const selectPan =
    activeInkTool === INK_TOOLS.SELECT &&
    event.button === 0 &&
    event.target === boardCanvas;

  if (!middleMouse && !spacePan && !selectPan) {
    return;
  }

  event.preventDefault();

  isPanning = true;

  panStart = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    left: boardViewport.scrollLeft,
    top: boardViewport.scrollTop
  };

  boardViewport.setPointerCapture(event.pointerId);

  boardViewport.classList.add("is-panning");
});

boardViewport.addEventListener("pointermove", event => {
  if (
    !isPanning ||
    !panStart ||
    event.pointerId !== panStart.pointerId
  ) {
    return;
  }

  boardViewport.scrollLeft =
    panStart.left - (event.clientX - panStart.x);

  boardViewport.scrollTop =
    panStart.top - (event.clientY - panStart.y);
});

function stopPanning(event) {
  if (
    !panStart ||
    (
      event?.pointerId !== undefined &&
      event.pointerId !== panStart.pointerId
    )
  ) {
    return;
  }

  isPanning = false;
  panStart = null;

  boardViewport.classList.remove("is-panning");
}

boardViewport.addEventListener("pointerup", stopPanning);
boardViewport.addEventListener("pointercancel", stopPanning);
boardViewport.addEventListener("lostpointercapture", stopPanning);


/* =========================================================
   KEYBOARD CONTROLS
========================================================= */

function isTypingTarget(target) {
  return (
    target instanceof HTMLElement &&
    (
      target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
    )
  );
}

window.addEventListener("keydown", event => {
  if (event.code === "Space" && !isTypingTarget(event.target)) {
    event.preventDefault();

    spacePressed = true;

    boardViewport.classList.add("space-pan-ready");
    return;
  }

  if (
    isTypingTarget(event.target) ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  ) {
    return;
  }

  const shortcuts = {
    v: INK_TOOLS.SELECT,
    p: INK_TOOLS.PEN,
    e: INK_TOOLS.ERASER,
    t: INK_TOOLS.TEXT,
    n: INK_TOOLS.STICKY
  };

  const tool = shortcuts[event.key.toLowerCase()];

  if (tool) {
    setActiveBoardTool(tool);
  }
});

window.addEventListener("keyup", event => {
  if (event.code === "Space") {
    spacePressed = false;

    boardViewport.classList.remove("space-pan-ready");
  }
});

window.addEventListener("blur", () => {
  spacePressed = false;

  stopPanning();

  if (drawing) {
    drawing = null;
  }

  boardViewport.classList.remove(
    "space-pan-ready",
    "is-panning"
  );
});


/* =========================================================
   PNG EXPORT
========================================================= */

async function exportWhiteboardAsPNG() {
  const exportButton = $("boardExportBtn");

  if (!boardCanvas || !exportButton) return;

  exportButton.disabled = true;

  const originalText = exportButton.textContent;

  exportButton.textContent = "Preparing…";

  try {
    const blob = await new Promise((resolve, reject) => {
      boardCanvas.toBlob(
        value => {
          if (value) {
            resolve(value);
          } else {
            reject(new Error("PNG export failed."));
          }
        },
        "image/png"
      );
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      `MashNote-Whiteboard-${new Date().toISOString().slice(0, 10)}.png`;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

  } catch (error) {
    console.error("[MashNote] PNG export failed:", error);

    alert("Could not export the whiteboard as PNG.");

  } finally {
    exportButton.disabled = false;
    exportButton.textContent = originalText;
  }
}

$("boardExportBtn").addEventListener(
  "click",
  exportWhiteboardAsPNG
);


/* =========================================================
   STARTUP
========================================================= */

async function initializeApp() {
  const loaded = await loadDocumentsFromAPI();

  if (!loaded) return;

  renderLibrary();

  if (documents.length) {
    activeDocumentId = Number(documents[0].id);

    openDocumentIds.add(activeDocumentId);
  }

  loadActiveDocument();

  setActiveView("whiteboard");

  initializeBoard();

  setActiveBoardTool(INK_TOOLS.SELECT);

  console.log("MashNote is ready.");
}

initializeApp();
