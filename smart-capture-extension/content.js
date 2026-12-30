(() => {
  const REGION_OVERLAY_ID = "smart-capture-region-overlay";
  const SELECTION_BOX_ID = "smart-capture-selection-box";
  const INSPECTOR_OVERLAY_ID = "smart-capture-inspector-overlay";
  const HIGHLIGHT_ID = "smart-capture-highlight";
  const TOAST_ID = "smart-capture-toast";

  let activeMode = null;
  let regionOverlay = null;
  let inspectorOverlay = null;
  let selectionBox = null;
  let highlight = null;
  let regionStart = null;
  let inspectorMoveHandler = null;
  let inspectorClickHandler = null;
  let escapeHandler = null;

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

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function nextFrame() {
    return new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
  }

  function createToast(message, isError = false) {
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = TOAST_ID;
      document.documentElement.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.toggle("smart-capture-error", isError);
    toast.classList.add("smart-capture-visible");
    clearTimeout(toast.hideTimer);
    toast.hideTimer = setTimeout(() => {
      toast.classList.remove("smart-capture-visible");
    }, 2600);
  }

  function removeElement(element) {
    if (element && element.parentNode) {
      element.parentNode.removeChild(element);
    }
  }

  function cleanupActiveMode() {
    if (escapeHandler) {
      document.removeEventListener("keydown", escapeHandler, true);
      escapeHandler = null;
    }
    if (inspectorMoveHandler) {
      document.removeEventListener("mousemove", inspectorMoveHandler, true);
      inspectorMoveHandler = null;
    }
    if (inspectorClickHandler) {
      document.removeEventListener("click", inspectorClickHandler, true);
      inspectorClickHandler = null;
    }

    removeElement(regionOverlay);
    removeElement(inspectorOverlay);
    removeElement(highlight);
    regionOverlay = null;
    inspectorOverlay = null;
    selectionBox = null;
    highlight = null;
    regionStart = null;
    activeMode = null;
  }

  function installEscapeHandler() {
    escapeHandler = (event) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      cleanupActiveMode();
      createToast("Capture cancelled.");
    };
    document.addEventListener("keydown", escapeHandler, true);
  }

  function rectToObject(rect) {
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height
    };
  }

  function getDocumentScrollHeight() {
    const root = document.documentElement;
    const body = document.body;
    return Math.max(
      root?.scrollHeight || 0,
      root?.offsetHeight || 0,
      body?.scrollHeight || 0,
      body?.offsetHeight || 0
    );
  }

  function getScrollPositions(scrollHeight, viewportHeight) {
    const maxScroll = Math.max(0, scrollHeight - viewportHeight);
    const positions = [0];

    for (
      let position = viewportHeight;
      position < maxScroll;
      position += viewportHeight
    ) {
      positions.push(position);
    }
    if (maxScroll > 0 && positions[positions.length - 1] !== maxScroll) {
      positions.push(maxScroll);
    }

    return positions;
  }

  function updateSelectionBox(start, end) {
    const left = Math.min(start.x, end.x);
    const top = Math.min(start.y, end.y);
    const width = Math.abs(end.x - start.x);
    const height = Math.abs(end.y - start.y);

    selectionBox.style.left = `${left}px`;
    selectionBox.style.top = `${top}px`;
    selectionBox.style.width = `${width}px`;
    selectionBox.style.height = `${height}px`;
  }

  function startRegionMode() {
    cleanupActiveMode();
    activeMode = "region";
    installEscapeHandler();

    regionOverlay = document.createElement("div");
    regionOverlay.id = REGION_OVERLAY_ID;
    selectionBox = document.createElement("div");
    selectionBox.id = SELECTION_BOX_ID;
    regionOverlay.appendChild(selectionBox);
    document.documentElement.appendChild(regionOverlay);

    regionOverlay.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) {
        return;
      }
      event.preventDefault();
      regionStart = { x: event.clientX, y: event.clientY };
      updateSelectionBox(regionStart, regionStart);
      regionOverlay.setPointerCapture(event.pointerId);
    });

    regionOverlay.addEventListener("pointermove", (event) => {
      if (!regionStart) {
        return;
      }
      event.preventDefault();
      updateSelectionBox(regionStart, {
        x: event.clientX,
        y: event.clientY
      });
    });

    regionOverlay.addEventListener("pointerup", (event) => {
      if (!regionStart) {
        return;
      }
      event.preventDefault();
      const end = { x: event.clientX, y: event.clientY };
      const left = Math.min(regionStart.x, end.x);
      const top = Math.min(regionStart.y, end.y);
      const width = Math.abs(end.x - regionStart.x);
      const height = Math.abs(end.y - regionStart.y);
      cleanupActiveMode();

      if (width < 2 || height < 2) {
        createToast("Drag a larger area to capture.", true);
        return;
      }

      createToast("Capturing selected region...");
      sendRuntimeMessage({
        type: "capture-region",
        rect: { left, top, width, height },
        dpr: window.devicePixelRatio
      })
        .then((response) => {
          if (!response || !response.ok) {
            throw new Error(response?.error || "Region capture failed.");
          }
        })
        .catch((error) => createToast(error.message, true));
    });
  }

  function updateHighlight(element) {
    if (!highlight) {
      return;
    }
    const rect = element.getBoundingClientRect();
    highlight.style.left = `${rect.left}px`;
    highlight.style.top = `${rect.top}px`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
  }

  function getInspectableElement(clientX, clientY) {
    if (inspectorOverlay) {
      inspectorOverlay.style.setProperty(
        "pointer-events",
        "none",
        "important"
      );
    }

    let element;
    try {
      element = document.elementFromPoint(clientX, clientY);
    } finally {
      if (inspectorOverlay) {
        inspectorOverlay.style.removeProperty("pointer-events");
      }
    }

    if (
      !element ||
      element.id === REGION_OVERLAY_ID ||
      element.id === INSPECTOR_OVERLAY_ID ||
      element.id === HIGHLIGHT_ID
    ) {
      return null;
    }
    return element;
  }

  async function captureBoundingBox(element) {
    const rect = element.getBoundingClientRect();
    createToast("Capturing element bounds...");
    const response = await sendRuntimeMessage({
      type: "capture-region",
      rect: rectToObject(rect),
      dpr: window.devicePixelRatio
    });
    if (!response || !response.ok) {
      throw new Error(response?.error || "Element capture failed.");
    }
  }

  async function captureScrollableElement(element) {
    const scrollHeight = element.scrollHeight;
    const clientHeight = element.clientHeight;
    const dpr = window.devicePixelRatio;
    const positions = getScrollPositions(scrollHeight, clientHeight);

    const captures = [];
    let previousScrollTop = 0;

    for (let index = 0; index < positions.length; index += 1) {
      const position = positions[index];
      element.scrollTop = position;
      await nextFrame();

      const actualPosition = element.scrollTop;
      const rect = element.getBoundingClientRect();
      const response = await sendRuntimeMessage({
        type: "capture-scroll-slice",
        rect: rectToObject(rect),
        dpr
      });
      if (!response || !response.ok) {
        throw new Error(response?.error || "Scrollable capture failed.");
      }

      const sliceOffset =
        index === 0
          ? 0
          : Math.max(
              0,
              previousScrollTop + clientHeight - actualPosition
            );

      captures.push({
        dataUrl: response.dataUrl,
        scrollTop: actualPosition,
        sliceOffset
      });
      previousScrollTop = actualPosition;

      if (index < positions.length - 1) {
        await delay(550);
      }
    }

    const stitchResponse = await sendRuntimeMessage({
      type: "stitch-scroll-capture",
      captures,
      scrollHeight,
      dpr
    });
    if (!stitchResponse || !stitchResponse.ok) {
      throw new Error(stitchResponse?.error || "Scrollable stitch failed.");
    }
  }

  async function captureFullPage() {
    const rootStyle = document.documentElement.style;
    const originalScrollBehavior = rootStyle.getPropertyValue(
      "scroll-behavior"
    );
    const originalScrollBehaviorPriority =
      rootStyle.getPropertyPriority("scroll-behavior");
    const originalScrollX = window.scrollX;
    const originalScrollY = window.scrollY;
    const viewportHeight = window.innerHeight;
    const dpr = window.devicePixelRatio;
    const captures = [];
    let previousScrollTop = 0;
    let scrollHeight = getDocumentScrollHeight();

    createToast("Capturing full page...");
    rootStyle.setProperty("scroll-behavior", "auto", "important");

    try {
      const positions = getScrollPositions(scrollHeight, viewportHeight);

      for (let index = 0; index < positions.length; index += 1) {
        const position = positions[index];
        window.scrollTo(0, position);
        await nextFrame();

        const actualPosition = window.scrollY;
        const response = await sendRuntimeMessage({
          type: "capture-scroll-slice",
          rect: {
            left: 0,
            top: 0,
            width: window.innerWidth,
            height: viewportHeight
          },
          dpr
        });
        if (!response || !response.ok) {
          throw new Error(response?.error || "Full-page capture failed.");
        }

        const sliceOffset =
          index === 0
            ? 0
            : Math.max(
                0,
                previousScrollTop + viewportHeight - actualPosition
              );

        captures.push({
          dataUrl: response.dataUrl,
          scrollTop: actualPosition,
          sliceOffset
        });
        previousScrollTop = actualPosition;

        if (index < positions.length - 1) {
          await delay(550);
        }
      }

      const currentScrollHeight = getDocumentScrollHeight();
      if (currentScrollHeight > scrollHeight) {
        scrollHeight = currentScrollHeight;
        const extraPositions = getScrollPositions(
          scrollHeight,
          viewportHeight
        ).filter((position) => position > previousScrollTop);

        for (let index = 0; index < extraPositions.length; index += 1) {
          const position = extraPositions[index];
          window.scrollTo(0, position);
          await nextFrame();

          const actualPosition = window.scrollY;
          const response = await sendRuntimeMessage({
            type: "capture-scroll-slice",
            rect: {
              left: 0,
              top: 0,
              width: window.innerWidth,
              height: viewportHeight
            },
            dpr
          });
          if (!response || !response.ok) {
            throw new Error(response?.error || "Full-page capture failed.");
          }

          captures.push({
            dataUrl: response.dataUrl,
            scrollTop: actualPosition,
            sliceOffset: Math.max(
              0,
              previousScrollTop + viewportHeight - actualPosition
            )
          });
          previousScrollTop = actualPosition;

          if (index < extraPositions.length - 1) {
            await delay(550);
          }
        }
      }

      const stitchResponse = await sendRuntimeMessage({
        type: "stitch-scroll-capture",
        captures,
        scrollHeight,
        dpr
      });
      if (!stitchResponse || !stitchResponse.ok) {
        throw new Error(stitchResponse?.error || "Full-page stitch failed.");
      }
    } finally {
      window.scrollTo(originalScrollX, originalScrollY);
      if (originalScrollBehavior) {
        rootStyle.setProperty(
          "scroll-behavior",
          originalScrollBehavior,
          originalScrollBehaviorPriority
        );
      } else {
        rootStyle.removeProperty("scroll-behavior");
      }
    }
  }

  function startInspectorMode() {
    cleanupActiveMode();
    activeMode = "inspector";
    installEscapeHandler();

    inspectorOverlay = document.createElement("div");
    inspectorOverlay.id = INSPECTOR_OVERLAY_ID;
    document.documentElement.appendChild(inspectorOverlay);

    highlight = document.createElement("div");
    highlight.id = HIGHLIGHT_ID;
    document.documentElement.appendChild(highlight);

    inspectorMoveHandler = (event) => {
      const element = getInspectableElement(event.clientX, event.clientY);
      if (!element) {
        highlight.classList.add("smart-capture-hidden");
        return;
      }
      highlight.classList.remove("smart-capture-hidden");
      updateHighlight(element);
    };

    inspectorClickHandler = (event) => {
      const element = getInspectableElement(event.clientX, event.clientY);
      if (!element) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      cleanupActiveMode();

      const isScrollable =
        element.clientHeight > 0 &&
        element.scrollHeight > element.clientHeight;
      createToast(
        isScrollable
          ? "Capturing scrollable element..."
          : "Capturing element bounds..."
      );

      const capturePromise = isScrollable
        ? captureScrollableElement(element)
        : captureBoundingBox(element);

      capturePromise.catch((error) =>
        createToast(error.message || "Capture failed.", true)
      );
    };

    document.addEventListener("mousemove", inspectorMoveHandler, true);
    document.addEventListener("click", inspectorClickHandler, true);
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "start-region") {
      startRegionMode();
      sendResponse({ ok: true });
      return false;
    }
    if (message.type === "start-inspector") {
      startInspectorMode();
      sendResponse({ ok: true });
      return false;
    }
    if (message.type === "start-full-page") {
      cleanupActiveMode();
      captureFullPage().catch((error) =>
        createToast(error.message || "Full-page capture failed.", true)
      );
      sendResponse({ ok: true });
      return false;
    }
    return false;
  });
})();
