(() => {
  const canvas = document.getElementById("capture-canvas");
  const context = canvas.getContext("2d");
  const status = document.getElementById("status");
  const toast = document.getElementById("toast");
  const toolButtons = [...document.querySelectorAll("[data-tool]")];

  let capturedImage = null;
  let annotations = [];
  let markerCount = 0;
  let activeTool = "rectangle";
  let dragStart = null;
  let dragPreview = null;
  let toastTimer = null;

  function sendRuntimeMessage(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, (response) => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        resolve(response);
      });
    });
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("visible");
    }, 1800);
  }

  function getCaptureId() {
    return new URLSearchParams(window.location.search).get("captureId");
  }

  async function getPendingCapture() {
    const captureId = getCaptureId();
    try {
      const response = await sendRuntimeMessage({
        type: "get-pending-capture",
        captureId
      });
      if (response && response.ok && response.dataUrl) {
        return response.dataUrl;
      }
    } catch (error) {
      console.warn("Smart Capture: background handoff unavailable.", error);
    }

    const stored = await chrome.storage.local.get([
      "pendingCaptureId",
      "pendingCapture"
    ]);
    if (
      stored.pendingCapture &&
      (!captureId || stored.pendingCaptureId === captureId)
    ) {
      return stored.pendingCapture;
    }
    throw new Error("The captured image is no longer available.");
  }

  function loadImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("The capture could not be decoded."));
      image.src = dataUrl;
    });
  }

  function getDisplayScale() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return 1;
    }
    return Math.max(
      canvas.width / rect.width,
      canvas.height / rect.height
    );
  }

  function drawAnnotation(annotation, scale) {
    context.save();
    context.strokeStyle = "#ff3b30";
    context.fillStyle = "#ff3b30";
    context.lineWidth = 4 * scale;
    context.lineJoin = "round";

    if (annotation.type === "rectangle") {
      const x = Math.min(annotation.startX, annotation.endX);
      const y = Math.min(annotation.startY, annotation.endY);
      const width = Math.abs(annotation.endX - annotation.startX);
      const height = Math.abs(annotation.endY - annotation.startY);
      context.strokeRect(x, y, width, height);
    } else if (annotation.type === "ellipse") {
      const centerX = (annotation.startX + annotation.endX) / 2;
      const centerY = (annotation.startY + annotation.endY) / 2;
      const radiusX = Math.abs(annotation.endX - annotation.startX) / 2;
      const radiusY = Math.abs(annotation.endY - annotation.startY) / 2;
      context.beginPath();
      context.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, Math.PI * 2);
      context.stroke();
    } else if (annotation.type === "marker") {
      const radius = 18 * scale;
      context.beginPath();
      context.arc(annotation.x, annotation.y, radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ffffff";
      context.font = `700 ${22 * scale}px Arial, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(annotation.number), annotation.x, annotation.y + scale);
    }

    context.restore();
  }

  function render() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (!capturedImage) {
      return;
    }

    context.drawImage(capturedImage, 0, 0, canvas.width, canvas.height);
    const scale = getDisplayScale();
    annotations.forEach((annotation) => drawAnnotation(annotation, scale));
    if (dragPreview) {
      drawAnnotation(dragPreview, scale);
    }
  }

  function getCanvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function setTool(tool) {
    activeTool = tool;
    toolButtons.forEach((button) => {
      button.classList.toggle("active", button.dataset.tool === tool);
    });
  }

  function undo() {
    const removed = annotations.pop();
    if (removed && removed.type === "marker") {
      markerCount = Math.max(0, markerCount - 1);
    }
    render();
  }

  function resetAnnotations() {
    annotations = [];
    markerCount = 0;
    dragStart = null;
    dragPreview = null;
    render();
  }

  function canvasToBlob() {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Unable to encode the annotated image."));
        }
      }, "image/png");
    });
  }

  async function downloadCapture() {
    try {
      const blob = await canvasToBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `capture-${Date.now()}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      showToast(error.message);
    }
  }

  async function copyCapture() {
    try {
      if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
        throw new Error("Clipboard image writing is unavailable.");
      }
      const blob = await canvasToBlob();
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob })
      ]);
      showToast("Copied!");
    } catch (error) {
      showToast(error.message || "Unable to copy the image.");
    }
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!capturedImage || event.button !== 0) {
      return;
    }
    event.preventDefault();
    const point = getCanvasPoint(event);

    if (activeTool === "marker") {
      markerCount += 1;
      annotations.push({
        type: "marker",
        x: point.x,
        y: point.y,
        number: markerCount
      });
      render();
      return;
    }

    dragStart = point;
    dragPreview = {
      type: activeTool,
      startX: point.x,
      startY: point.y,
      endX: point.x,
      endY: point.y
    };
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!dragStart || !dragPreview) {
      return;
    }
    const point = getCanvasPoint(event);
    dragPreview.endX = point.x;
    dragPreview.endY = point.y;
    render();
  });

  canvas.addEventListener("pointerup", (event) => {
    if (!dragStart || !dragPreview) {
      return;
    }
    const point = getCanvasPoint(event);
    dragPreview.endX = point.x;
    dragPreview.endY = point.y;
    const width = Math.abs(dragPreview.endX - dragPreview.startX);
    const height = Math.abs(dragPreview.endY - dragPreview.startY);

    if (width >= 2 && height >= 2) {
      annotations.push(dragPreview);
    }
    dragStart = null;
    dragPreview = null;
    render();
  });

  canvas.addEventListener("pointercancel", () => {
    dragStart = null;
    dragPreview = null;
    render();
  });

  toolButtons.forEach((button) => {
    button.addEventListener("click", () => setTool(button.dataset.tool));
  });
  document.getElementById("undo").addEventListener("click", undo);
  document.getElementById("reset").addEventListener("click", resetAnnotations);
  document.getElementById("download").addEventListener("click", downloadCapture);
  document.getElementById("copy").addEventListener("click", copyCapture);

  document.addEventListener("keydown", (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === "z"
    ) {
      event.preventDefault();
      undo();
    }
  });

  async function initialize() {
    try {
      const dataUrl = await getPendingCapture();
      capturedImage = await loadImage(dataUrl);
      canvas.width = capturedImage.naturalWidth;
      canvas.height = capturedImage.naturalHeight;
      status.textContent = "Capture ready";
      render();
      await chrome.storage.local.remove([
        "pendingCaptureId",
        "pendingCapture"
      ]);
    } catch (error) {
      status.textContent = error.message;
      status.classList.add("error");
      console.warn("Smart Capture: editor initialization failed.", error);
    }
  }

  initialize();
})();
