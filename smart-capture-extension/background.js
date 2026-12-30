const CAPTURE_INTERVAL_MS = 550;
const pendingCaptures = new Map();

let captureQueue = Promise.resolve();
let lastCaptureStartedAt = 0;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function captureVisibleTab(windowId) {
  const queued = captureQueue.then(async () => {
    const elapsed = Date.now() - lastCaptureStartedAt;
    const waitMs = Math.max(0, CAPTURE_INTERVAL_MS - elapsed);
    if (waitMs > 0) {
      await delay(waitMs);
    }

    lastCaptureStartedAt = Date.now();
    return new Promise((resolve, reject) => {
      chrome.tabs.captureVisibleTab(
        windowId,
        { format: "png" },
        (dataUrl) => {
          const error = chrome.runtime.lastError;
          if (error) {
            reject(new Error(error.message));
            return;
          }
          if (!dataUrl) {
            reject(new Error("Chrome returned an empty capture."));
            return;
          }
          resolve(dataUrl);
        }
      );
    });
  });

  captureQueue = queued.catch(() => {});
  return queued;
}

async function loadBitmap(dataUrl) {
  const response = await fetch(dataUrl);
  if (!response.ok) {
    throw new Error("Unable to read the captured image.");
  }
  return createImageBitmap(await response.blob());
}

function blobToDataUrl(blob) {
  return blob.arrayBuffer().then((buffer) => {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    }

    return `data:image/png;base64,${btoa(binary)}`;
  });
}

function validateRect(rect) {
  if (!rect) {
    throw new Error("A capture rectangle is required.");
  }

  const values = [rect.left, rect.top, rect.width, rect.height];
  if (!values.every(Number.isFinite)) {
    throw new Error("The capture rectangle contains invalid coordinates.");
  }
  if (rect.width <= 0 || rect.height <= 0) {
    throw new Error("The capture rectangle has no area.");
  }
}

async function cropDataUrl(dataUrl, rect, dpr) {
  validateRect(rect);

  const scale = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const bitmap = await loadBitmap(dataUrl);
  const sourceLeft = Math.max(0, Math.round(rect.left * scale));
  const sourceTop = Math.max(0, Math.round(rect.top * scale));
  const sourceRight = Math.min(
    bitmap.width,
    Math.round((rect.left + rect.width) * scale)
  );
  const sourceBottom = Math.min(
    bitmap.height,
    Math.round((rect.top + rect.height) * scale)
  );
  const width = sourceRight - sourceLeft;
  const height = sourceBottom - sourceTop;

  if (width <= 0 || height <= 0) {
    bitmap.close();
    throw new Error("The selected area is outside the visible tab.");
  }

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  context.drawImage(
    bitmap,
    sourceLeft,
    sourceTop,
    width,
    height,
    0,
    0,
    width,
    height
  );
  bitmap.close();

  const blob = await canvas.convertToBlob({ type: "image/png" });
  return blobToDataUrl(blob);
}

async function captureAndCrop(windowId, rect, dpr) {
  const dataUrl = await captureVisibleTab(windowId);
  return cropDataUrl(dataUrl, rect, dpr);
}

async function stitchCaptures(captures, scrollHeight, dpr) {
  if (!Array.isArray(captures) || captures.length === 0) {
    throw new Error("No scroll captures were supplied.");
  }

  const scale = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const bitmaps = [];
  try {
    for (const capture of captures) {
      bitmaps.push(await loadBitmap(capture.dataUrl));
    }

    const outputWidth = bitmaps[0].width;
    const outputHeight = Math.max(1, Math.round(scrollHeight * scale));
    const canvas = new OffscreenCanvas(outputWidth, outputHeight);
    const context = canvas.getContext("2d");

    captures.forEach((capture, index) => {
      const bitmap = bitmaps[index];
      const sourceOffset = Math.max(
        0,
        Math.round((capture.sliceOffset || 0) * scale)
      );
      const destinationY = Math.max(
        0,
        Math.round(
          ((capture.scrollTop || 0) + (capture.sliceOffset || 0)) * scale
        )
      );
      const sourceHeight = Math.min(
        bitmap.height - sourceOffset,
        outputHeight - destinationY
      );

      if (sourceHeight <= 0) {
        return;
      }

      context.drawImage(
        bitmap,
        0,
        sourceOffset,
        bitmap.width,
        sourceHeight,
        0,
        destinationY,
        bitmap.width,
        sourceHeight
      );
    });

    const blob = await canvas.convertToBlob({ type: "image/png" });
    return blobToDataUrl(blob);
  } finally {
    bitmaps.forEach((bitmap) => bitmap.close());
  }
}

async function openEditor(dataUrl) {
  const captureId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  pendingCaptures.set(captureId, dataUrl);

  try {
    await chrome.storage.local.set({
      pendingCaptureId: captureId,
      pendingCapture: dataUrl
    });
  } catch (error) {
    console.warn("Smart Capture: storage quota exceeded; using in-memory handoff.", error);
  }

  await chrome.tabs.create({
    url: chrome.runtime.getURL(`editor.html?captureId=${encodeURIComponent(captureId)}`)
  });
}

async function getPendingCapture(captureId) {
  if (pendingCaptures.has(captureId)) {
    const dataUrl = pendingCaptures.get(captureId);
    pendingCaptures.delete(captureId);
    return dataUrl;
  }

  const stored = await chrome.storage.local.get([
    "pendingCaptureId",
    "pendingCapture"
  ]);
  if (stored.pendingCaptureId === captureId) {
    return stored.pendingCapture;
  }
  return null;
}

function showBadge(tabId) {
  chrome.action.setBadgeText({ tabId, text: "!" });
  chrome.action.setBadgeBackgroundColor({ tabId, color: "#ff3b30" });
  setTimeout(() => {
    chrome.action.setBadgeText({ tabId, text: "" });
  }, 2200);
}

function reportRestrictedPage(tabId, error) {
  console.warn("Smart Capture: this page is restricted or unavailable.", error);
  try {
    showBadge(tabId);
  } catch (badgeError) {
    console.warn("Smart Capture: unable to show the badge.", badgeError);
  }
}

async function handleContextMenuClick(info, tab) {
  if (!tab || !tab.id) {
    return;
  }

  if (info.menuItemId === "smart-capture-visible") {
    try {
      const dataUrl = await captureVisibleTab(tab.windowId);
      await openEditor(dataUrl);
    } catch (error) {
      reportRestrictedPage(tab.id, error);
    }
    return;
  }

  const messageTypes = {
    "smart-capture-region": "start-region",
    "smart-capture-inspector": "start-inspector",
    "smart-capture-full-page": "start-full-page"
  };
  const messageType = messageTypes[info.menuItemId];
  if (!messageType) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: messageType });
  } catch (error) {
    reportRestrictedPage(tab.id, error);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    if (chrome.runtime.lastError) {
      console.warn("Smart Capture: unable to clear context menus.", chrome.runtime.lastError);
    }

    chrome.contextMenus.create({
      id: "smart-capture",
      title: "Smart Capture",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "smart-capture-visible",
      parentId: "smart-capture",
      title: "Capture Visible Area",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "smart-capture-full-page",
      parentId: "smart-capture",
      title: "Capture Full Page",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "smart-capture-region",
      parentId: "smart-capture",
      title: "Capture Selected Region",
      contexts: ["all"]
    });
    chrome.contextMenus.create({
      id: "smart-capture-inspector",
      parentId: "smart-capture",
      title: "Capture Scrollable Node (Element)",
      contexts: ["all"]
    });
  });
});

chrome.contextMenus.onClicked.addListener(handleContextMenuClick);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "capture-region") {
    if (!sender.tab) {
      sendResponse({ ok: false, error: "No source tab was supplied." });
      return false;
    }

    captureAndCrop(sender.tab.windowId, message.rect, message.dpr)
      .then(openEditor)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.warn("Smart Capture: region capture failed.", error);
        sendResponse({ ok: false, error: error.message });
      });
    return true;
  }

  if (message.type === "capture-scroll-slice") {
    if (!sender.tab) {
      sendResponse({ ok: false, error: "No source tab was supplied." });
      return false;
    }

    captureAndCrop(sender.tab.windowId, message.rect, message.dpr)
      .then((dataUrl) => sendResponse({ ok: true, dataUrl }))
      .catch((error) => {
        console.warn("Smart Capture: scroll slice capture failed.", error);
        sendResponse({ ok: false, error: error.message });
      });
    return true;
  }

  if (message.type === "stitch-scroll-capture") {
    stitchCaptures(message.captures, message.scrollHeight, message.dpr)
      .then(openEditor)
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.warn("Smart Capture: scroll stitch failed.", error);
        sendResponse({ ok: false, error: error.message });
      });
    return true;
  }

  if (message.type === "get-pending-capture") {
    getPendingCapture(message.captureId)
      .then((dataUrl) =>
        sendResponse(
          dataUrl
            ? { ok: true, dataUrl }
            : { ok: false, error: "The capture is no longer available." }
        )
      )
      .catch((error) =>
        sendResponse({ ok: false, error: error.message })
      );
    return true;
  }

  return false;
});
