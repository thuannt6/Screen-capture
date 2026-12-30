# Chrome Web Store Listing

This document is grounded in the current repository implementation. It does not
describe any server, account, cloud service, telemetry, or remote data transfer.

## 1. Store Name & Short Description

### Title options

The Chrome Web Store name limit is 45 characters. These options are concise
and describe implemented behavior:

1. `Smart Capture - Screenshot & Annotate` — 37 characters
2. `Smart Capture - Region & Scroll` — 31 characters
3. `Smart Capture - Capture & Annotate` — 34 characters

Recommended title: **Smart Capture - Screenshot & Annotate**

### Short description options

The Chrome Web Store short-description limit is 132 characters. All options
below are within that limit.

1. `Capture a visible area, full page, selected region, or scrollable element, then annotate and export it locally.` — **112 characters**
2. `Capture visible areas, full pages, selected regions, or scrollable elements and annotate them locally.` — **102 characters**
3. `Capture, annotate, and export visible areas, full pages, regions, or scrollable elements on any webpage.` — **104 characters**

Recommended short description:

> Capture a visible area, full page, selected region, or scrollable element, then annotate and export it locally.

**Exact character count: 111**

The third option says "any webpage," but the extension cannot run on restricted
Chrome pages or the Chrome Web Store. The recommended description avoids that
overstatement.

## 2. Detailed Description

### English — default listing

**Smart Capture**

Capture the visible browser area, drag a region, or inspect a DOM element,
then annotate the result in a dedicated dark-mode editor.

**Capture modes**

1. **Capture Visible Area**
   - Right-click the page and choose **Smart Capture > Capture Visible Area**.
   - The extension captures the current visible tab viewport immediately.
   - The result opens in the built-in editor.

2. **Capture Full Page**
   - Right-click the page and choose **Smart Capture > Capture Full Page**.
   - The extension scrolls through the entire document and captures each visible
     viewport.
   - The service worker stitches the viewport slices into one complete image,
     then opens the editor.
   - The original scroll position is restored after capture.

3. **Capture Selected Region**
   - Right-click the page and choose **Smart Capture > Capture Selected Region**.
   - A full-page fixed overlay appears with crosshair-style selection.
   - Drag a rectangle on the visible viewport and release to capture it.
   - Press **Escape** to cancel selection.
   - The service worker crops the visible-tab image to the selected CSS
     coordinates and opens the editor.

4. **Capture Scrollable Node (Element)**
   - Right-click the page and choose
     **Smart Capture > Capture Scrollable Node (Element)**.
   - Move the pointer over the page to inspect DOM elements. The element under
     the pointer receives a semi-transparent blue highlight and border; move
     over a child or parent container to inspect that element.
   - Click an element to select it. Press **Escape** to cancel inspection.
   - A transparent interaction overlay prevents page links and ad clicks from
     opening while the element is being inspected.
   - If `scrollHeight > clientHeight`, the extension step-scrolls the element
     from its top to its maximum scroll position.
   - At each step it captures the visible tab, crops to the element's bounding
     rectangle, and sends the slice back for stitching.
   - The service worker stitches the slices vertically into one tall Canvas
     image. If the element is not scrollable, the extension captures its
     bounding box instead.

**Built-in image editor**

After a capture completes, Smart Capture opens `editor.html` in a new tab.
The editor renders the image on an HTML5 Canvas and provides:

- A **Rectangle** tool for drawing hollow red rectangles by dragging.
- An **Ellipse** tool for drawing hollow red circles or ellipses by dragging.
- A **Marker** tool for stamping auto-incrementing numbered red badges with
  white bold numbers.
- **Undo** and **Ctrl+Z** (or **Command+Z** on macOS) to remove the last
  annotation.
- **Reset** to clear annotations and restore the original capture.
- **Download PNG** to save a file named `capture-<timestamp>.png`.
- **Copy to Clipboard** to write the annotated PNG to the clipboard using
  `ClipboardItem` and `image/png`; a brief "Copied!" toast confirms success.

**Usage**

- All capture modes are available through the right-click
  **Smart Capture** context-menu parent and its four sub-items.
- Region selection and element inspection can be cancelled with **Escape**.
- The editor is a separate browser tab and uses a floating dark toolbar.

**Limitations**

- Chrome internal pages such as `chrome://` pages and the Chrome Web Store
  cannot be injected with the content script or captured. The extension logs a
  warning and shows a temporary red `!` badge on the current tab.
- Content scripts are configured for HTTP and HTTPS pages only.
- Region and element capture crop the currently visible tab; they do not
  capture content outside the current viewport unless the element is
  step-scrolled.
- Scrollable-node capture waits at least 550 ms between capture calls to
  respect Chrome's visible-tab capture rate limit. Long elements therefore
  take longer to process.
- CSS coordinates are multiplied by `window.devicePixelRatio` when cropping
  and stitching, so HiDPI/Retina captures use device-pixel coordinates.
- The editor's clipboard action requires browser/OS clipboard support and
  a successful user gesture.

### Vietnamese — translated listing copy

**Smart Capture**

Chụp vùng đang hiển thị trong trình duyệt, chụp toàn trang, kéo chọn một vùng
hoặc kiểm tra một phần tử DOM, sau đó chú thích kết quả trong trình chỉnh sửa
tối màu tích hợp.

**Các chế độ chụp**

1. **Chụp vùng đang hiển thị**
   - Nhấp chuột phải, chọn **Smart Capture > Capture Visible Area**.
   - Tiện ích chụp ngay vùng hiện đang hiển thị của tab.
   - Kết quả được mở trong trình chỉnh sửa tích hợp.

2. **Chụp toàn trang**
   - Nhấp chuột phải, chọn **Smart Capture > Capture Full Page**.
   - Tiện ích cuộn qua toàn bộ tài liệu và chụp từng vùng đang hiển thị.
   - Service worker ghép các lát vùng hiển thị thành một ảnh hoàn chỉnh rồi mở
     trình chỉnh sửa.
   - Vị trí cuộn ban đầu được khôi phục sau khi chụp.

3. **Chụp vùng đã chọn**
   - Nhấp chuột phải, chọn **Smart Capture > Capture Selected Region**.
   - Một lớp phủ toàn trang xuất hiện để kéo chọn vùng.
   - Kéo một hình chữ nhật trên vùng đang hiển thị rồi thả chuột để chụp.
   - Nhấn **Escape** để hủy.
   - Service worker cắt ảnh tab đang hiển thị theo tọa độ CSS đã chọn rồi mở
     trình chỉnh sửa.

4. **Chụp phần tử DOM có thể cuộn**
   - Nhấp chuột phải, chọn
     **Smart Capture > Capture Scrollable Node (Element)**.
   - Di chuột qua trang để kiểm tra các phần tử DOM. Phần tử dưới con trỏ được
     đánh dấu bằng lớp xanh trong suốt và viền xanh; di chuột sang phần tử con
     hoặc phần tử cha để kiểm tra phần tử đó.
   - Nhấp vào một phần tử để chọn. Nhấn **Escape** để hủy chế độ kiểm tra.
   - Một lớp tương tác trong suốt ngăn các liên kết và quảng cáo của trang mở
     trong khi kiểm tra phần tử.
   - Nếu `scrollHeight > clientHeight`, tiện ích cuộn từng bước từ đầu đến vị
     trí cuộn tối đa.
   - Mỗi bước chụp tab đang hiển thị, cắt theo vùng hình chữ nhật của phần tử,
     rồi gửi các lát ảnh để ghép dọc.
   - Service worker ghép các lát thành một ảnh Canvas cao. Nếu phần tử không
     cuộn được, tiện ích chỉ chụp vùng hình chữ nhật của phần tử.

**Trình chỉnh sửa ảnh tích hợp**

Sau khi chụp xong, Smart Capture mở `editor.html` trong tab mới. Trình chỉnh
sửa hiển thị ảnh trên HTML5 Canvas và cung cấp:

- Công cụ **Rectangle** để vẽ hình chữ nhật đỏ rỗng bằng cách kéo.
- Công cụ **Ellipse** để vẽ hình tròn hoặc ellipse đỏ rỗng bằng cách kéo.
- Công cụ **Marker** để đánh số tự động bằng huy hiệu đỏ, số màu trắng đậm.
- **Undo** và **Ctrl+Z** (hoặc **Command+Z** trên macOS) để bỏ chú thích cuối.
- **Reset** để xóa chú thích và khôi phục ảnh gốc.
- **Download PNG** để lưu tệp `capture-<timestamp>.png`.
- **Copy to Clipboard** để ghi ảnh PNG đã chú thích vào bộ nhớ tạm bằng
  `ClipboardItem` và `image/png`; thông báo "Copied!" xác nhận thành công.

**Cách sử dụng**

- Bốn chế độ chụp đều có trong menu ngữ cảnh nhấp chuột phải
  **Smart Capture** và bốn mục con.
- Có thể hủy chế độ kéo vùng hoặc kiểm tra phần tử bằng **Escape**.
- Trình chỉnh sửa là một tab trình duyệt riêng với thanh công cụ tối màu nổi.

**Giới hạn**

- Không thể chèn content script hoặc chụp các trang nội bộ của Chrome như
  `chrome://` và Chrome Web Store. Tiện ích ghi cảnh báo và hiển thị huy hiệu
  đỏ `!` tạm thời trên tab hiện tại.
- Content script chỉ được cấu hình cho trang HTTP và HTTPS.
- Chụp vùng hoặc phần tử chỉ cắt tab đang hiển thị; nội dung ngoài vùng xem
  hiện tại không được chụp trừ khi phần tử được cuộn từng bước.
- Chụp phần tử cuộn phải chờ ít nhất 550 ms giữa các lần chụp để tuân thủ
  giới hạn tốc độ của Chrome. Phần tử dài sẽ xử lý lâu hơn.
- Tọa độ CSS được nhân với `window.devicePixelRatio` khi cắt và ghép để dùng
  tọa độ pixel thiết bị trên màn hình HiDPI/Retina.
- Chức năng sao chép vào bộ nhớ tạm cần trình duyệt/hệ điều hành hỗ trợ và
  thao tác người dùng hợp lệ.

**Ngôn ngữ:** Tiếng Anh là ngôn ngữ mặc định của listing. Bản tiếng Việt
ở trên là nội dung dịch để dùng khi tạo locale tiếng Việt; repository không
chứa cấu hình locale riêng cho Chrome Web Store.

## 3. Category & Language Recommendations

- **Recommended category:** Productivity
- **Reason:** The extension performs a focused browser capture and annotation
  workflow. It is not a general photo editor or a content-management tool.
- **Default language:** English
- **Optional translated locale:** Vietnamese
- **Locale note:** The repository contains English UI strings and no
  Chrome Web Store locale metadata. The Vietnamese text above is ready to use
  as translated listing copy, but it should be reviewed by a native speaker
  before upload.

## 4. Single Purpose Description

Smart Capture captures a visible browser area, a complete page, a dragged
region, or a selected scrollable DOM element and opens the result in a built-in
Canvas editor for annotation, PNG download, and clipboard copy.

## 5. Permission Justifications

The manifest declares four permissions and one host permission.

| Manifest field | Why it is needed | User-data handling |
|---|---|---|
| `contextMenus` | Registers the `Smart Capture` parent menu and its four sub-items: visible-area capture, full-page capture, region capture, and element inspection. | The extension only creates menu entries and responds to menu clicks. It does not read menu text from pages or send menu data anywhere. |
| `tabs` | Uses `chrome.tabs.captureVisibleTab()` for PNG capture, `chrome.tabs.sendMessage()` to start full-page, region, and inspection modes, and `chrome.tabs.create()` to open the editor tab. The code uses the source tab's ID and `windowId` for orchestration. | It does not read tab history or browse a user's tab list. It processes only the active tab selected by the context-menu action and the source tab's ID/window ID needed for capture. |
| `storage` | Stores a pending capture data URL and capture ID in `chrome.storage.local` so the editor tab can retrieve the image. The editor removes these keys after successful initialization. | Capture data stays in the browser's local extension storage. It is not uploaded or synced. The in-memory `pendingCaptures` Map is also used as a handoff path. |
| `clipboardWrite` | Allows the editor to call `navigator.clipboard.write()` with a `ClipboardItem` containing `image/png` after the user clicks **Copy to Clipboard**. | The extension writes only the annotated capture selected by the user. It does not read clipboard contents. |
| `<all_urls>` host permission | Enables `captureVisibleTab()` and tab messaging across normal webpages. The content-script declaration itself is restricted to `http://*/*` and `https://*/*`. | The extension does not send page data to a server. It reads only DOM geometry and element scroll metrics needed for selection/cropping, and uses the visible-tab screenshot returned by Chrome. |

### Permission scope notes

- The manifest does **not** declare `activeTab`, `scripting`, or any
  `declarativeNetRequest` permission.
- The manifest does **not** declare a popup or browser-action popup.
- The `<all_urls>` host permission is broader than the content-script match
  list. It is used by the service worker's tab capture orchestration. Chrome
  internal pages and the Chrome Web Store remain inaccessible to the
  extension.

## 6. Remote Code & Data Usage Disclosures

### Remote code

- **External scripts/CDNs:** None.
- **Remote modules or runtime downloads:** None.
- **Bundled code:** `background.js`, `content.js`, `editor.js`, local CSS, and
  local HTML are loaded directly from the extension package.
- **Network requests:** The code uses `fetch()` only on a `data:` URL produced
  from `captureVisibleTab()` or an OffscreenCanvas PNG. It does not fetch a
  remote URL.

### Data usage

- Captures are created from Chrome's visible-tab screenshot API.
- Region coordinates, element bounding rectangles, scroll positions, and
  device-pixel ratios are passed between the content script and service worker.
- Capture data URLs are temporarily held in memory and may be stored in
  `chrome.storage.local` for editor handoff.
- The editor removes `pendingCaptureId` and `pendingCapture` after successful
  initialization.
- The extension does not use a backend server, cloud storage, account,
  analytics, telemetry, advertising, or remote logging.
- The extension does not transmit capture or page data to the developer or a
  third party.
- Downloaded PNGs are written by the browser to the user's chosen download
  location. Clipboard copy writes only when the user activates that action.

### Privacy Practices tab — draft answers

Use these answers as a drafting basis and verify them against the current
Chrome Web Store form at upload time.

**Does the extension collect or use user data?**

Draft answer: **No data is collected or transmitted by the extension.** It
processes screenshots and DOM geometry locally in the browser. A pending
capture data URL is temporarily held in extension-local storage for handoff to
the editor.

**What types of data are collected?**

Draft answer: **None.** The extension does not collect a data set or send user
data to a developer or third party. Browser-local capture data is processed
only to render and export the user's selected image.

**Is data sold to third parties?**

Draft answer: **No.**

**Is data used for purposes unrelated to the item's single purpose?**

Draft answer: **No.**

**Is data transferred to third parties?**

Draft answer: **No.**

**Data retention**

Draft answer: Capture data is temporary browser-local state. The editor
removes the pending capture keys after successful initialization. The
in-memory handoff entry is deleted when the editor retrieves it. If editor
initialization fails, the pending local-storage entry may remain until
manually cleared or overwritten by a later capture.

**Privacy policy URL**

`[TODO: fill before upload]`

**Support email**

`[TODO: fill before upload]`

**Data safety/reviewer note**

The privacy declaration should accurately distinguish "processes user-selected
screen content locally" from "collects user data." The current code has no
server endpoint and no remote analytics.

## 7. Promotional Asset & Screenshot Checklist

### Screenshot requirements

Prepare screenshots at either:

- **1280 x 800 px**, or
- **640 x 400 px**

Use real extension output. Do not use mockups that show features absent from
the repository.

### Required screenshot sequence

1. **Context menu with all four capture modes**
   - Capture a normal HTTP/HTTPS page with the right-click menu open.
   - Show the `Smart Capture` parent and:
     - `Capture Visible Area`
     - `Capture Full Page`
     - `Capture Selected Region`
     - `Capture Scrollable Node (Element)`
   - Caption: "Right-click access to visible-area, full-page, region, and scrollable-element capture."

2. **Region selection overlay**
   - Activate `Capture Selected Region`.
   - Show the fixed overlay, crosshair cursor, and a visible red selection box.
   - Caption: "Drag a rectangle to capture a selected region."

3. **Scrollable-node inspector**
   - Activate `Capture Scrollable Node (Element)`.
   - Hover over a child or parent container and show the blue semi-transparent
     highlight and border.
   - Caption: "Hover over DOM elements and select a child or parent container."

4. **Scrollable-element stitched result**
   - Select a genuinely scrollable element, then show the editor after the
     step-scroll and stitch completes.
   - Show a tall capture that extends beyond the element's original visible
     viewport.
   - Caption: "Step-scroll and stitch a tall scrollable DOM element."

5. **Editor annotation toolbar**
   - Open a captured image in the editor.
   - Show the dark floating toolbar and at least one red rectangle, one
     ellipse, and two numbered markers.
   - Caption: "Annotate with red rectangles, ellipses, and numbered markers."

6. **Editor export actions**
   - Show the editor with `Download PNG` and `Copy to Clipboard` visible.
   - Optionally show the brief "Copied!" toast after a successful clipboard
     action.
   - Caption: "Download the annotated PNG or copy it to the clipboard."

### Promotional tiles

These assets are optional unless the store submission flow requires them.

- **Marquee promo tile:** 1400 x 560 px
  - Use a real editor screenshot or a clean composition based on the editor UI.
  - Include the extension name and one concise line: "Capture, annotate, and
    export."
  - Do not show a backend or cloud feature.

- **Small promo tile:** 440 x 280 px
  - Use the same visual style as the marquee.
  - Show the extension name and a capture/editor symbol.
  - Avoid small text that is unreadable at this size.

### Asset safety

- Blur or remove personal information from test pages.
- Do not include browser-account names, email addresses, private documents,
  authentication tokens, or confidential page content.
- Ensure the screenshots demonstrate only implemented behavior.

## 8. Reviewer Notes

Use a normal HTTP or HTTPS test page. Chrome internal pages and the Chrome Web
Store cannot be tested because the extension cannot inject content scripts
there.

1. **Install**
   - Load the unpacked extension in Chrome.
   - Open a normal HTTP/HTTPS page.
   - Right-click and confirm the `Smart Capture` parent menu appears.

2. **Capture Visible Area**
   - Right-click and choose
     **Smart Capture > Capture Visible Area**.
   - Confirm a new editor tab opens.
   - Confirm the captured image is displayed on the Canvas.

3. **Capture Selected Region**
   - Return to the test page.
   - Right-click and choose
     **Smart Capture > Capture Selected Region**.
   - Drag a rectangle over the visible page.
   - Confirm the editor opens with only the selected region.
   - Press **Escape** once on a separate attempt to confirm cancellation.

4. **Capture Scrollable Node**
   - Use a page containing a scrollable DOM container.
   - Right-click and choose
     **Smart Capture > Capture Scrollable Node (Element)**.
   - Move the pointer over child and parent containers; confirm the blue
     highlight follows the element under the pointer.
   - Click a scrollable container.
   - Confirm the capture takes multiple steps and that the editor opens with a
     tall stitched image.
   - On a separate attempt, press **Escape** to confirm cancellation.
   - For a non-scrollable element, click it and confirm the editor receives its
     bounding-box capture.

5. **Editor tools**
   - Select **Rectangle** and drag to draw a hollow red rectangle.
   - Select **Ellipse** and drag to draw a hollow red ellipse/circle.
   - Select **Marker** and click multiple locations; confirm badges are
     numbered 1, 2, 3...
   - Click **Undo** or press **Ctrl+Z** / **Command+Z** and confirm the last
     annotation disappears.
   - Click **Reset** and confirm annotations clear while the original capture
     remains.

6. **Export**
   - Click **Download PNG** and confirm a file named
     `capture-<timestamp>.png` downloads.
   - Click **Copy to Clipboard** and confirm a "Copied!" toast appears.
   - Paste into a clipboard-capable image application to confirm the PNG is
     available.

7. **Restricted-page handling**
   - Open a `chrome://` page or the Chrome Web Store.
   - Right-click and choose a capture mode.
   - Confirm the extension does not crash. The service worker logs a warning
     and the tab action may show a temporary red `!` badge.

## Upload Checklist

- [ ] Choose one title option and verify its character count.
- [ ] Paste the recommended short description and verify it remains within
      132 characters.
- [ ] Paste the English detailed description as the default listing.
- [ ] Decide whether to add the Vietnamese translated listing as a locale.
- [ ] Add all required screenshots in 1280 x 800 or 640 x 400 format.
- [ ] Add optional marquee/small promo assets if required by the submission
      workflow.
- [ ] Replace `[TODO: fill before upload]` for the privacy policy URL.
- [ ] Replace `[TODO: fill before upload]` for the support email.
- [ ] Review the Privacy Practices answers against the current Chrome Web Store
      form.
- [ ] Run the reviewer test sequence above on a clean Chrome profile.
