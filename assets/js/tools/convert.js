(() => {
  "use strict";

  function encode(canvas, type, quality) {
    return new Promise(resolve => canvas.toBlob(resolve, type, quality));
  }

  function render(root) {
    root.innerHTML = `
      <div class="wb wb--split">
        <section class="pane">
          <div class="pane-h"><b>Source image</b><button class="btn btn--quiet" type="button">Clear</button></div>
          <div class="pane-b">
            <label class="field">Choose or drop an image
              <input class="inp" type="file" accept="image/*">
            </label>
            <p class="hint">Preview and resizing stay on your device. Only “Upload and convert” sends a PNG copy to our server.</p>
            <canvas hidden aria-label="Image preview" style="max-width:100%;height:auto"></canvas>
            <p class="hint" data-source></p>
          </div>
        </section>
        <section class="pane">
          <div class="pane-h"><b>Output</b></div>
          <div class="pane-b">
            <label class="field">Output format
              <select class="sel">
                <option>PNG</option><option>JPEG</option><option>WebP</option>
                <option>GIF</option><option>AVIF</option><option>TIFF</option>
              </select>
            </label>
            <label class="field">Maximum width (px)
              <input class="inp" type="number" min="1" max="16384" placeholder="Original width">
            </label>
            <label class="field">Quality (%) for JPEG, WebP and AVIF
              <input class="inp" type="number" min="1" max="100" value="90" disabled>
            </label>
            <button class="btn btn--primary" type="button" disabled>Convert</button>
            <p role="status" class="hint">Choose an image to start.</p>
            <div data-confirm hidden>
              <p>This browser cannot encode that format. Send a PNG copy to our server for this conversion? The server processes it in memory.</p>
              <button class="btn btn--primary" type="button">Upload and convert</button>
              <button class="btn btn--quiet" type="button">Cancel</button>
            </div>
            <div data-result hidden><a class="btn btn--primary" download>Download</a></div>
          </div>
        </section>
      </div>`;

    const [picker, width, quality] = root.querySelectorAll("input");
    const [clear, convert, upload, cancel] = root.querySelectorAll("button");
    const format = root.querySelector("select");
    const preview = root.querySelector("canvas");
    const source = root.querySelector("[data-source]");
    const status = root.querySelector('[role="status"]');
    const confirmation = root.querySelector("[data-confirm]");
    const result = root.querySelector("[data-result]");
    const link = root.querySelector("a");
    let image, pending, request;
    let revision = 0;
    let selection = 0;

    function message(text, error = false) {
      status.className = error ? "callout" : "hint";
      status.dataset.tone = error ? "bad" : "";
      status.textContent = text;
    }

    function invalidate() {
      revision++;
      request?.abort();
      pending = null;
      confirmation.hidden = result.hidden = true;
      if (link.hasAttribute("href")) URL.revokeObjectURL(link.href);
      link.removeAttribute("href");
      quality.disabled = !["JPEG", "WebP", "AVIF"].includes(format.value);
      convert.disabled = !image;
      message(image ? "Ready to convert." : "Choose an image to start.");
    }

    async function load(file) {
      const id = ++selection;
      image?.close();
      image = null;
      invalidate();
      preview.hidden = true;
      preview.width = 0;
      source.textContent = "";
      picker.value = "";
      if (!file) return;
      message("Reading image…");
      try {
        const bitmap = await createImageBitmap(file);
        if (id !== selection) return bitmap.close();
        const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
        preview.width = Math.max(1, Math.round(bitmap.width * scale));
        preview.height = Math.max(1, Math.round(bitmap.height * scale));
        preview.getContext("2d").drawImage(bitmap, 0, 0, preview.width, preview.height);
        preview.hidden = false;
        image = bitmap;
        source.textContent = `${bitmap.width} × ${bitmap.height} px · ${TK.bytes(file.size)}`;
        invalidate();
      } catch {
        if (id === selection) message("Cannot read this image. Choose a valid PNG or JPEG.", true);
      }
    }

    function finish(blob, job, where) {
      if (job.id !== revision) return;
      convert.disabled = false;
      if (!blob?.size || blob.type !== job.type) {
        message("Conversion failed. Try a smaller image or another format.", true);
        return;
      }
      link.href = URL.createObjectURL(blob);
      link.download = `converted.${job.ext}`;
      link.textContent = `Download ${format.value}`;
      result.hidden = false;
      message(`${where} · ${job.width} × ${job.height} px · ${TK.bytes(blob.size)}`);
    }

    convert.onclick = async () => {
      invalidate();
      if (!image || !width.reportValidity() || !quality.reportValidity()) return;
      const ext = format.value.toLowerCase();
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(image.width, width.valueAsNumber || image.width);
      canvas.height = Math.max(1, Math.round(image.height * canvas.width / image.width));
      const job = { id: revision, type: `image/${ext}`, ext: ext === "jpeg" ? "jpg" : ext,
        width: canvas.width, height: canvas.height, quality: quality.valueAsNumber || 90 };
      convert.disabled = true;
      message("Converting on this device…");
      try {
        const context = canvas.getContext("2d");
        if (ext === "jpeg") {
          context.fillStyle = "white";
          context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await encode(canvas, job.type, job.quality / 100);
        if (job.id !== revision) return;
        if (blob?.type === job.type) return finish(blob, job, "On device");
        // Canvas returns PNG when the requested encoder is unavailable.
        const png = blob?.type === "image/png" ? blob : await encode(canvas, "image/png");
        if (job.id !== revision) return;
        if (!png?.size || png.size > 50 * 1024 * 1024) {
          convert.disabled = false;
          return message("Cannot prepare a PNG under 50 MB. Reduce the maximum width.", true);
        }
        pending = { job, png };
        message(`${format.value} requires server conversion. Upload size: ${TK.bytes(png.size)}.`);
        confirmation.hidden = false;
        upload.focus();
      } catch {
        finish(null, job);
      }
    };

    upload.onclick = async () => {
      if (!pending) return;
      const { job, png } = pending;
      pending = null;
      confirmation.hidden = true;
      message("Uploading and converting…");
      const data = new FormData();
      data.set("format", job.type);
      data.set("quality", String(job.quality));
      data.set("file", png, "image.png");
      const controller = new AbortController();
      request = controller;
      const timer = setTimeout(() => controller.abort(), 60000);
      try {
        const response = await fetch("/api/convert", { method: "POST", body: data, signal: controller.signal });
        finish(response.ok ? await response.blob() : null, job, "Server");
      } catch {
        finish(null, job);
      } finally {
        clearTimeout(timer);
      }
    };

    picker.onchange = () => load(picker.files[0]);
    root.ondragover = event => event.preventDefault();
    root.ondrop = event => {
      event.preventDefault();
      if (event.dataTransfer.files.length) load(event.dataTransfer.files[0]);
    };
    format.oninput = width.oninput = quality.oninput = invalidate;
    cancel.onclick = () => { invalidate(); convert.focus(); };
    clear.onclick = () => {
      width.value = "";
      quality.value = "90";
      format.selectedIndex = 0;
      load(null);
      picker.focus();
    };
  }

  render.about = "<p>For example, set a 1200 × 800 photo to a maximum width of 600 to get 600 × 400 pixels. Smaller pictures are never enlarged. JPEG replaces transparency with white. GIF uses a limited palette. Only a single frame is converted, and original metadata is not copied.</p>";
  TK.mount("convert", render);
})();
