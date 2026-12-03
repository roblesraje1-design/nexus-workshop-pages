const updates = [
  {
    date: "2026-12-03",
    time: "Now",
    project: "EchoStream",
    title: "EchoStream joins the workshop shelf.",
    description: "Rebranded the streaming catalogue browser as EchoStream: a new echo-mark logo, matching app and tab icons, twelve colour themes, and Vidy added beside the existing streaming sources. Nexus Tech now carries an EchoStream project page and this dashboard a fifth project card.",
    tags: ["Rebrand", "Themes", "New project page"]
  },
  {
    date: "2026-12-02",
    time: "Now",
    project: "Workshop",
    title: "Restored the local testing inbox and added note-by-note handoff.",
    description: "Removed the public project-board interface, restored the original project shelf and browser-local feedback inbox, and added an Export note ZIP with readable note details and the original attachments for chat.",
    tags: ["Testing inbox", "Screenshot handoff", "Local-first"]
  },
  {
    date: "2026-12-01",
    time: "Earlier",
    project: "Workshop",
    title: "Added a local-first testing inbox and handoff bundle.",
    description: "Built note capture for projects, test types, details, screenshots, and supported files; added IndexedDB persistence, image previews, and versioned JSON export/restore. Added Rules.md, persistent project context, and agent read-first instructions. Notes stay in this browser until the bundle is attached in chat.",
    tags: ["Feedback inbox", "Attachments", "Project rules"]
  },
  {
    date: "2026-12-01",
    time: "Earlier",
    project: "Workshop",
    title: "The workbench is taking shape.",
    description: "Started a home for project status and field notes: a distinct Nexus interface, a live-filterable activity stream, and a clearer view of what is actually in motion.",
    tags: ["Interface", "Activity log", "Workshop"]
  },
  {
    date: "2026-12-01",
    time: "Earlier today",
    project: "Nexus Tech",
    title: "Gave every project its own concept render.",
    description: "Created original concept art for ArcOS, AuraXR, DayChain, and PitchCraft, then placed each render on its project page. PitchCraft’s real app screenshot stays separate and clearly identifiable.",
    tags: ["Four concept renders", "Project pages", "Visual design"]
  },
  {
    date: "2026-12-01",
    time: "Earlier today",
    project: "Nexus Tech",
    title: "Sharpened the brand and rewrote the home-page opening.",
    description: "Deepened the black palette, made the reds crisper, changed the headline to “Professional hobbyists,” and gave PitchCraft its own illustrated home-page card.",
    tags: ["Palette", "Brand", "PitchCraft"]
  },
  {
    date: "2026-11-30",
    time: "Recent",
    project: "Nexus Tech",
    title: "Rebuilt the project shelf as a bento grid.",
    description: "Gave ArcOS and PitchCraft more room, added distinct visuals for each project, and reworked the typography and studio section.",
    tags: ["Home page", "Responsive layout", "Project cards"]
  },
  {
    date: "2026-11-30",
    time: "Recent",
    project: "ArcOS",
    title: "Tightened the ArcOS story to match the build.",
    description: "Removed the unrelated Kai-OS/Puter entry and setup image. Described the iframe app engine accurately and removed unsupported fast-switching and media-rendering claims.",
    tags: ["Project page", "Copy accuracy", "Iframe apps"]
  }
];

const DB_NAME = "nexus-workshop";
const DB_VERSION = 1;
const STORE = "feedback";
const MAX_NOTE_BYTES = 16 * 1024 * 1024;
const MAX_FILES_PER_NOTE = 30;
const MAX_BUNDLE_BYTES = 40 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "pdf", "txt", "log", "json"]);
const DB = openDatabase();

const dateEl = document.querySelector("#today");
const yearEl = document.querySelector("#footer-year");
const now = new Date();
if (dateEl) dateEl.textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(now);
if (yearEl) yearEl.textContent = now.getFullYear();

const list = document.querySelector("#activity-list");
const filter = document.querySelector("#filter");
const navLinks = [...document.querySelectorAll(".nav-link")];
const byProject = new Map(updates.map((item) => [item.project, item.project]));
if (filter) {
  for (const project of byProject.keys()) {
    if (![...filter.options].some((option) => option.value === project)) {
      const option = document.createElement("option");
      option.value = project;
      option.textContent = project;
      filter.append(option);
    }
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("This browser does not support local note storage. Try a current version of Chrome, Firefox, Safari, or Edge."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("The browser could not open local note storage."));
    request.onblocked = () => reject(new Error("Local note storage is busy in another tab. Close another Workshop tab and retry."));
  });
}

async function dbRequest(mode, action) {
  const db = await DB;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    try {
      result = action(store);
    } catch (error) {
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(result?.result);
    tx.onerror = () => reject(tx.error || result?.error || new Error("Browser storage failed."));
    tx.onabort = () => reject(tx.error || result?.error || new Error("Browser storage was interrupted."));
  });
}

const getNotes = () => dbRequest("readonly", (store) => store.getAll());
const putNote = (note) => dbRequest("readwrite", (store) => store.put(note));
const removeNote = (id) => dbRequest("readwrite", (store) => store.delete(id));

function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric", year: "numeric" }).format(new Date(year, month - 1, day));
}

function renderUpdates(project = "all") {
  if (!list) return;
  const visible = updates.filter((item) => project === "all" || item.project === project);
  if (!visible.length) {
    list.innerHTML = '<div class="empty-state"><b>No notes for this project yet.</b>When there is real work to log, it will show up here.</div>';
    return;
  }
  const groups = new Map();
  visible.forEach((item) => {
    if (!groups.has(item.date)) groups.set(item.date, []);
    groups.get(item.date).push(item);
  });
  list.replaceChildren();
  for (const [date, items] of groups) {
    const group = document.createElement("section");
    group.className = "date-group";
    const heading = document.createElement("h3");
    heading.className = "date-label";
    heading.textContent = formatDate(date);
    group.append(heading);
    for (const item of items) {
      const entry = document.createElement("article");
      entry.className = "activity-entry";
      const marker = document.createElement("span");
      marker.className = "entry-marker";
      marker.setAttribute("aria-hidden", "true");
      marker.innerHTML = "<i></i>";
      const body = document.createElement("div");
      body.className = "entry-body";
      const meta = document.createElement("div");
      meta.className = "entry-meta";
      const time = document.createElement("time");
      time.textContent = item.time;
      const projectName = document.createElement("span");
      projectName.className = "entry-project";
      projectName.textContent = item.project;
      meta.append(time, projectName);
      const title = document.createElement("h4");
      title.className = "entry-title";
      title.textContent = item.title;
      const description = document.createElement("p");
      description.className = "entry-description";
      description.textContent = item.description;
      const tags = document.createElement("div");
      tags.className = "entry-tags";
      item.tags.forEach((label) => {
        const tag = document.createElement("span");
        tag.textContent = label;
        tags.append(tag);
      });
      body.append(meta, title, description, tags);
      entry.append(marker, body);
      group.append(entry);
    }
    list.append(group);
  }
}

filter?.addEventListener("change", () => renderUpdates(filter.value));
renderUpdates(filter?.value || "all");
navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.forEach((item) => item.classList.remove("is-active"));
    link.classList.add("is-active");
  });
});

const noteDialog = document.querySelector("#note-dialog");
const noteForm = document.querySelector("#note-form");
const noteFiles = document.querySelector("#note-files");
const preview = document.querySelector("#attachment-preview");
const dropZone = document.querySelector("#drop-zone");
const formMessage = document.querySelector("#form-message");
const feedbackList = document.querySelector("#feedback-list");
const feedbackSummary = document.querySelector("#feedback-summary");
const feedbackCount = document.querySelector("#feedback-count");
const exportButton = document.querySelector("#export-bundle");
let selectedFiles = [];
let currentNotes = [];
const previewUrls = new Set();

function safeMessage(message) {
  if (formMessage) formMessage.textContent = message || "";
}

function revokePreviewUrls() {
  previewUrls.forEach((url) => URL.revokeObjectURL(url));
  previewUrls.clear();
}

function openNoteDialog() {
  if (!noteDialog?.showModal) {
    safeMessage("This browser cannot open the note form. Try a current browser version.");
    return;
  }
  safeMessage("");
  noteDialog.showModal();
  document.querySelector("#note-title")?.focus();
}

document.querySelectorAll("[data-open-note]").forEach((button) => button.addEventListener("click", openNoteDialog));
document.querySelectorAll("[data-close-note]").forEach((button) => button.addEventListener("click", () => noteDialog?.close()));
noteDialog?.addEventListener("click", (event) => {
  if (event.target === noteDialog) noteDialog.close();
});
noteDialog?.addEventListener("close", () => {
  selectedFiles = [];
  noteForm?.reset();
  if (noteFiles) noteFiles.value = "";
  if (preview) preview.replaceChildren();
  safeMessage("");
});

function fileExtension(file) {
  return file.name.includes(".") ? file.name.split(".").pop().toLowerCase() : "";
}

function updateFilePreview() {
  if (!preview) return;
  revokePreviewUrls();
  preview.replaceChildren();
  selectedFiles.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "preview-file";
    if (file.type.startsWith("image/")) {
      const image = document.createElement("img");
      const url = URL.createObjectURL(file);
      previewUrls.add(url);
      image.src = url;
      image.alt = file.name;
      item.append(image);
    } else {
      const label = document.createElement("span");
      label.textContent = file.name;
      item.append(label);
    }
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove ${file.name}`);
    remove.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      updateFilePreview();
    });
    item.append(remove);
    preview.append(item);
  });
}

function addFiles(files) {
  const incoming = [...files];
  const next = [...selectedFiles];
  for (const file of incoming) {
    const extension = fileExtension(file);
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      safeMessage(`${file.name}: that file type is not supported.`);
      return;
    }
    if (next.some((existing) => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified)) continue;
    next.push(file);
  }
  if (next.length > MAX_FILES_PER_NOTE) {
    safeMessage(`A note can have at most ${MAX_FILES_PER_NOTE} attachments.`);
    return;
  }
  const bytes = next.reduce((sum, file) => sum + file.size, 0);
  if (bytes > MAX_NOTE_BYTES) {
    safeMessage("Attachments for one note must total 16 MB or less. Remove a file or choose smaller screenshots.");
    return;
  }
  selectedFiles = next;
  safeMessage("");
  updateFilePreview();
}

noteFiles?.addEventListener("change", () => {
  addFiles(noteFiles.files || []);
  noteFiles.value = "";
});
["dragenter", "dragover"].forEach((type) => dropZone?.addEventListener(type, (event) => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
}));
["dragleave", "drop"].forEach((type) => dropZone?.addEventListener(type, (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
}));
dropZone?.addEventListener("drop", (event) => addFiles(event.dataTransfer?.files || []));

function makeFeedbackElement(note) {
  const card = document.createElement("article");
  card.className = "feedback-card";
  const main = document.createElement("div");
  main.className = "feedback-main";
  const meta = document.createElement("div");
  meta.className = "feedback-meta";
  const date = document.createElement("time");
  date.dateTime = note.createdAt;
  date.textContent = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(note.createdAt));
  const project = document.createElement("span");
  project.className = "feedback-project";
  project.textContent = note.project;
  const type = document.createElement("span");
  type.className = "feedback-type";
  type.textContent = note.kind;
  meta.append(date, project, type);
  const title = document.createElement("h3");
  title.textContent = note.title;
  main.append(meta, title);
  if (note.body) {
    const body = document.createElement("p");
    body.className = "feedback-body";
    body.textContent = note.body;
    main.append(body);
  }
  if (note.attachments?.length) {
    const attachments = document.createElement("div");
    attachments.className = "feedback-attachments";
    note.attachments.forEach((attachment) => {
      if (attachment.type?.startsWith("image/") && attachment.blob instanceof Blob) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "attachment-thumb";
        button.setAttribute("aria-label", `Open image ${attachment.name}`);
        const image = document.createElement("img");
        const url = URL.createObjectURL(attachment.blob);
        previewUrls.add(url);
        image.src = url;
        image.alt = attachment.name;
        button.append(image);
        button.addEventListener("click", () => openImageViewer(url, attachment.name));
        attachments.append(button);
      } else {
        const file = document.createElement("span");
        file.className = "attachment-file";
        const extension = document.createElement("span");
        extension.textContent = fileExtension(attachment) || "FILE";
        file.append(extension, document.createTextNode(attachment.name));
        attachments.append(file);
      }
    });
    main.append(attachments);
  }
  const actions = document.createElement("div");
  actions.className = "feedback-actions";
  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "icon-button danger";
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", `Delete note: ${note.title}`);
  deleteButton.addEventListener("click", async () => {
    if (!window.confirm(`Delete “${note.title}” and its attachments from this browser?`)) return;
    try {
      await removeNote(note.id);
      await refreshFeedback();
    } catch (error) {
      setInboxMessage(error.message || "Could not delete this note.");
    }
  });
  const exportNoteButton = document.createElement("button");
  exportNoteButton.type = "button";
  exportNoteButton.className = "button button-small export-note-button";
  exportNoteButton.textContent = "Export note";
  exportNoteButton.addEventListener("click", () => downloadSingleNote(note, exportNoteButton));
  actions.append(exportNoteButton, deleteButton);
  card.append(main, actions);
  return card;
}

function openImageViewer(url, name) {
  const viewer = document.querySelector("#image-viewer");
  const image = viewer?.querySelector("img");
  if (!viewer || !image) return;
  image.src = url;
  image.alt = name;
  viewer.showModal();
}

document.querySelector("[data-close-viewer]")?.addEventListener("click", () => document.querySelector("#image-viewer")?.close());
document.querySelector("#image-viewer")?.addEventListener("click", (event) => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

function setInboxMessage(message) {
  if (feedbackSummary) feedbackSummary.textContent = message;
}

async function refreshFeedback() {
  if (!feedbackList) return;
  try {
    currentNotes = (await getNotes()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    revokePreviewUrls();
    feedbackList.replaceChildren();
    currentNotes.forEach((note) => feedbackList.append(makeFeedbackElement(note)));
    const count = currentNotes.length;
    if (feedbackCount) feedbackCount.textContent = String(count);
    if (exportButton) exportButton.disabled = count === 0;
    setInboxMessage(count ? `${count} saved ${count === 1 ? "note" : "notes"} · stored in this browser` : "Your notes will appear here.");
    if (!count) {
      const empty = document.createElement("div");
      empty.className = "feedback-empty";
      const title = document.createElement("b");
      title.textContent = "Nothing in the inbox yet.";
      empty.append(title, document.createTextNode("When testing a build, add a note and attach screenshots here."));
      feedbackList.append(empty);
    }
  } catch (error) {
    setInboxMessage(error.message || "Could not read local notes.");
    if (exportButton) exportButton.disabled = true;
  }
}

noteForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  safeMessage("");
  const data = new FormData(noteForm);
  const title = String(data.get("title") || "").trim();
  const body = String(data.get("body") || "").trim();
  const project = String(data.get("project") || "Other");
  const kind = String(data.get("kind") || "General note");
  if (!title) {
    safeMessage("Add a short title so this note is easy to find later.");
    document.querySelector("#note-title")?.focus();
    return;
  }
  const attachmentsBytes = selectedFiles.reduce((sum, file) => sum + file.size, 0);
  if (attachmentsBytes > MAX_NOTE_BYTES) {
    safeMessage("Attachments for one note must total 16 MB or less.");
    return;
  }
  const note = {
    id: crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt: new Date().toISOString(),
    project,
    kind,
    title,
    body,
    attachments: selectedFiles.map((file) => ({ name: file.name, type: file.type || "application/octet-stream", size: file.size, blob: file }))
  };
  const submit = noteForm.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  try {
    await putNote(note);
    noteForm.reset();
    selectedFiles = [];
    updateFilePreview();
    noteDialog.close();
    await refreshFeedback();
  } catch (error) {
    const reason = error?.name === "QuotaExceededError" ? "Browser storage is full. Export and delete older notes, or choose smaller attachments." : (error.message || "The note could not be saved.");
    safeMessage(reason);
  } finally {
    if (submit) submit.disabled = false;
  }
});

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error("Could not read an attachment."));
    reader.onload = () => resolve(String(reader.result).split(",").pop());
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(value, type) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: type || "application/octet-stream" });
}

const ZIP_ENCODER = new TextEncoder();
const CRC32_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function writeZipUint16(view, offset, value) {
  view.setUint16(offset, value, true);
}

function writeZipUint32(view, offset, value) {
  view.setUint32(offset, value, true);
}

function safeArchiveName(name) {
  const cleaned = String(name || "attachment").replace(/[\/\\\x00-\x1f\x7f]/g, "_").replace(/^\.+$/, "_").slice(0, 180);
  return cleaned || "attachment";
}

function uniqueArchiveName(name, usedNames) {
  const safeName = safeArchiveName(name);
  if (!usedNames.has(safeName.toLowerCase())) {
    usedNames.add(safeName.toLowerCase());
    return safeName;
  }
  const dot = safeName.lastIndexOf(".");
  const stem = dot > 0 ? safeName.slice(0, dot) : safeName;
  const extension = dot > 0 ? safeName.slice(dot) : "";
  let index = 2;
  let candidate;
  do candidate = `${stem} (${index++})${extension}`;
  while (usedNames.has(candidate.toLowerCase()));
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function buildZip(files) {
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;
  const flags = 0x0800; // UTF-8 file names.
  for (const file of files) {
    const nameBytes = ZIP_ENCODER.encode(file.name);
    const data = file.data;
    const crc = crc32(data);
    const local = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(local.buffer);
    writeZipUint32(localView, 0, 0x04034b50);
    writeZipUint16(localView, 4, 20);
    writeZipUint16(localView, 6, flags);
    writeZipUint16(localView, 8, 0);
    writeZipUint16(localView, 10, 0);
    writeZipUint16(localView, 12, 0x0021); // 00:00:00, 1980-01-01.
    writeZipUint32(localView, 14, crc);
    writeZipUint32(localView, 18, data.length);
    writeZipUint32(localView, 22, data.length);
    writeZipUint16(localView, 26, nameBytes.length);
    writeZipUint16(localView, 28, 0);
    local.set(nameBytes, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    writeZipUint32(centralView, 0, 0x02014b50);
    writeZipUint16(centralView, 4, 20);
    writeZipUint16(centralView, 6, 20);
    writeZipUint16(centralView, 8, flags);
    writeZipUint16(centralView, 10, 0);
    writeZipUint16(centralView, 12, 0);
    writeZipUint16(centralView, 14, 0x0021);
    writeZipUint32(centralView, 16, crc);
    writeZipUint32(centralView, 20, data.length);
    writeZipUint32(centralView, 24, data.length);
    writeZipUint16(centralView, 28, nameBytes.length);
    writeZipUint16(centralView, 30, 0);
    writeZipUint16(centralView, 32, 0);
    writeZipUint16(centralView, 34, 0);
    writeZipUint16(centralView, 36, 0);
    writeZipUint32(centralView, 38, 0);
    writeZipUint32(centralView, 42, localOffset);
    central.set(nameBytes, 46);
    centralParts.push(central);
    localOffset += local.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  writeZipUint32(endView, 0, 0x06054b50);
  writeZipUint16(endView, 4, 0);
  writeZipUint16(endView, 6, 0);
  writeZipUint16(endView, 8, files.length);
  writeZipUint16(endView, 10, files.length);
  writeZipUint32(endView, 12, centralSize);
  writeZipUint32(endView, 16, localOffset);
  writeZipUint16(endView, 20, 0);
  return new Blob([...localParts, ...centralParts, end], { type: "application/zip" });
}

function triggerDownload(file, filename) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function downloadSingleNote(note, button) {
  if (button.disabled) return;
  button.disabled = true;
  setInboxMessage(`Preparing “${note.title}” with its attachments…`);
  try {
    const noteText = [
      `Title: ${note.title}`,
      `Project: ${note.project}`,
      `Type: ${note.kind}`,
      `Created: ${note.createdAt}`,
      "",
      "What happened:",
      note.body || "(No additional details provided.)",
      "",
      "Attachments are included in the attachments folder."
    ].join("\n");
    const files = [{ name: "note.txt", data: ZIP_ENCODER.encode(noteText) }];
    const usedNames = new Set(["note.txt"]);
    let totalBytes = 0;
    for (const attachment of note.attachments || []) {
      if (!(attachment.blob instanceof Blob)) throw new Error(`Could not read the attachment “${attachment.name || "file"}”.`);
      totalBytes += attachment.blob.size;
      if (totalBytes > MAX_NOTE_BYTES) throw new Error("Attachments for one note exceed the 16 MB export limit.");
      const name = uniqueArchiveName(attachment.name, usedNames);
      files.push({ name: `attachments/${name}`, data: new Uint8Array(await attachment.blob.arrayBuffer()) });
    }
    const archive = buildZip(files);
    const projectSlug = note.project.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "project";
    const titleSlug = note.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "note";
    triggerDownload(archive, `nexus-workshop-${projectSlug}-${titleSlug}-${new Date().toISOString().slice(0, 10)}.zip`);
    setInboxMessage("ZIP exported. Attach it in our chat; note.txt has the details and attachments/ contains the original files.");
  } catch (error) {
    setInboxMessage(error.message || "Could not export this note.");
  } finally {
    button.disabled = false;
  }
}

async function createBundle(notes) {
  const exportedNotes = [];
  let totalBytes = 0;
  for (const note of notes) {
    const attachments = [];
    for (const attachment of note.attachments || []) {
      const blob = attachment.blob;
      if (!(blob instanceof Blob)) throw new Error(`Could not read the attachment “${attachment.name || "file"}”.`);
      totalBytes += blob.size;
      if (totalBytes > MAX_BUNDLE_BYTES) throw new Error("This handoff would exceed 40 MB. Export fewer notes by deleting old notes after saving their bundle.");
      attachments.push({ name: attachment.name, type: attachment.type, size: blob.size, data: await blobToBase64(blob) });
    }
    const { id, createdAt, project, kind, title, body } = note;
    exportedNotes.push({ id, createdAt, project, kind, title, body, attachments });
  }
  return { format: "nexus-workshop-feedback", version: 1, exportedAt: new Date().toISOString(), notes: exportedNotes };
}

async function downloadBundle() {
  if (!currentNotes.length) return;
  exportButton.disabled = true;
  setInboxMessage("Preparing your handoff bundle…");
  try {
    const bundle = await createBundle(currentNotes);
    triggerDownload(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }), `nexus-workshop-handoff-${new Date().toISOString().slice(0, 10)}.json`);
    setInboxMessage("Handoff downloaded. Attach the JSON file in our chat so I can read the notes and screenshots.");
  } catch (error) {
    setInboxMessage(error.message || "Could not prepare the handoff bundle.");
  } finally {
    exportButton.disabled = currentNotes.length === 0;
  }
}

exportButton?.addEventListener("click", downloadBundle);
document.querySelector("#restore-bundle")?.addEventListener("click", () => document.querySelector("#restore-input")?.click());
document.querySelector("#restore-input")?.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (file.size > MAX_BUNDLE_BYTES * 1.5) {
    setInboxMessage("That handoff is too large to restore here (maximum 60 MB).");
    return;
  }
  try {
    const bundle = JSON.parse(await file.text());
    if (bundle.format !== "nexus-workshop-feedback" || bundle.version !== 1 || !Array.isArray(bundle.notes)) throw new Error("This file is not a supported Workshop handoff bundle.");
    const prepared = [];
    let totalBytes = 0;
    for (const item of bundle.notes) {
      if (!item || typeof item.title !== "string" || typeof item.project !== "string" || !Array.isArray(item.attachments)) throw new Error("The handoff contains a note with missing or invalid fields.");
      if (item.title.length > 100 || String(item.body || "").length > 5000 || item.attachments.length > MAX_FILES_PER_NOTE) throw new Error("The handoff contains a note that exceeds the allowed text or file count.");
      let noteBytes = 0;
      const attachments = item.attachments.map((attachment) => {
        const name = String(attachment.name || "attachment");
        const type = String(attachment.type || "application/octet-stream");
        const extension = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
        if (!ALLOWED_EXTENSIONS.has(extension)) throw new Error(`Unsupported attachment type in handoff: ${name}`);
        if (typeof attachment.data !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(attachment.data)) throw new Error(`Invalid attachment data in handoff: ${name}`);
        const blob = base64ToBlob(attachment.data, type);
        if (blob.size > MAX_NOTE_BYTES) throw new Error(`Attachment exceeds 16 MB: ${name}`);
        noteBytes += blob.size;
        totalBytes += blob.size;
        if (noteBytes > MAX_NOTE_BYTES) throw new Error(`Attachments for a note exceed 16 MB: ${String(item.title).slice(0, 100)}`);
        if (totalBytes > MAX_BUNDLE_BYTES) throw new Error("The handoff contains more than 40 MB of attachments.");
        return { name: name.slice(0, 240), type, size: blob.size, blob };
      });
      prepared.push({
        id: typeof item.id === "string" && item.id.length <= 150 ? item.id : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        createdAt: typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt)) ? item.createdAt : new Date().toISOString(),
        project: String(item.project).slice(0, 80),
        kind: String(item.kind || "General note").slice(0, 40),
        title: item.title.trim(),
        body: String(item.body || "").slice(0, 5000),
        attachments
      });
    }
    if (!prepared.length) throw new Error("No notes were found in that handoff.");
    const existing = await getNotes();
    const existingIds = new Set(existing.map((note) => note.id));
    for (const note of prepared) {
      if (existingIds.has(note.id)) {
        note.id = `${note.id}-import-${Date.now()}-${Math.random().toString(16).slice(2, 7)}`;
      }
      existingIds.add(note.id);
    }
    const db = await DB;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      prepared.forEach((note) => store.put(note));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("Could not save restored notes."));
      tx.onabort = () => reject(tx.error || new Error("Restoring notes was interrupted."));
    });
    await refreshFeedback();
    setInboxMessage(`Restored ${prepared.length} ${prepared.length === 1 ? "note" : "notes"}. Existing notes were kept; restored copies were added.`);
  } catch (error) {
    setInboxMessage(error.name === "QuotaExceededError" ? "Browser storage is full. Export and remove older notes, or restore a smaller bundle." : (error.message || "Could not restore this handoff bundle."));
  }
});

refreshFeedback();
