function demoRoad(ctx, width, height) {
  ctx.fillStyle = '#66686a';
  ctx.fillRect(0, 0, width, height);
  let seed = 19;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let count = 0; count < 18500; count++) {
    const shade = 82 + Math.floor(random() * 62);
    ctx.fillStyle = 'rgba(' + [shade, shade, shade, .7].join(',') + ')';
    ctx.fillRect(random() * width, random() * height, 1 + random() * 4, 1 + random() * 2);
  }
  ctx.strokeStyle = '#e0d5a3';
  ctx.lineWidth = 6;
  ctx.setLineDash([34, 24]);
  ctx.beginPath();
  ctx.moveTo(width * .21, height);
  ctx.lineTo(width * .44, 0);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const [x, y, rx, ry] of [[.61,.69,.12,.09], [.72,.29,.072,.053], [.41,.50,.035,.036]]) {
    ctx.beginPath();
    for (let point = 0; point < 34; point++) {
      const angle = point / 34 * Math.PI * 2;
      const jitter = .76 + random() * .34;
      const a = width * (x + Math.cos(angle) * rx * jitter);
      const b = height * (y + Math.sin(angle) * ry * jitter);
      if (point === 0) ctx.moveTo(a, b);
      else ctx.lineTo(a, b);
    }
    ctx.closePath();
    ctx.fillStyle = '#292a2a';
    ctx.strokeStyle = '#565455';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fill();
  }
}

export function darkRegions(data, width, height, threshold, minimum) {
  const count = width * height;
  const flags = new Uint8Array(count);
  for (let index = 0; index < count; index++) {
    const offset = index * 4;
    flags[index] = Number(.2126 * data[offset] + .7152 * data[offset + 1] + .0722 * data[offset + 2] < threshold);
  }
  const queue = new Uint32Array(count);
  const mask = new Uint8Array(count);
  const boxes = [];
  let covered = 0;
  for (let start = 0; start < count; start++) {
    if (!flags[start]) continue;
    queue[0] = start;
    flags[start] = 0;
    let end = 1;
    let left = width, right = 0, top = height, bottom = 0;
    function enqueue(next) {
      if (flags[next]) {
        flags[next] = 0;
        queue[end++] = next;
      }
    }
    for (let offset = 0; offset < end; offset++) {
      const index = queue[offset];
      const x = index % width;
      const y = Math.floor(index / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x > 0) enqueue(index - 1);
      if (x + 1 < width) enqueue(index + 1);
      if (y > 0) enqueue(index - width);
      if (y + 1 < height) enqueue(index + width);
    }
    if (end < minimum) continue;
    for (let offset = 0; offset < end; offset++) mask[queue[offset]] = 1;
    boxes.push({left, right, top, bottom});
    covered += end;
  }
  return {mask, boxes, covered};
}

export function mountVision(root) {
  root.insertAdjacentHTML('beforeend', `
    <div class="columns">
      <section class="panel"><h2>Road image</h2>
        <div class="actions"><label>Upload an image<input type="file" accept="image/png,image/jpeg,image/webp" id="road-file"></label>
        <button type="button" class="secondary" id="road-demo">Use sample road</button></div>
        <canvas width="640" height="360" role="img" aria-label="Road image with a segmentation overlay" id="road"></canvas>
      </section>
      <section class="panel"><h2>Segmentation controls</h2>
        <label class="controls">Brightness threshold <output id="threshold-label"></output>
          <input id="threshold" type="range" min="15" max="155" value="65"></label>
        <label class="controls">Minimum region size <output id="area-label"></output>
          <input id="area" type="range" min="15" max="1500" value="180"></label>
        <p><label><span><input type="checkbox" id="overlay" checked> Show mask overlay</span></label></p>
        <div class="action-row">
          <label>Mask tool<select id="brush-mode"><option value="">View</option><option value="paint">Paint</option><option value="erase">Erase</option></select></label>
          <label>Brush radius<input id="brush-size" type="range" min="2" max="48" value="12"></label>
        </div>
        <div class="action-row controls">
          <button type="button" class="secondary" id="reset-mask">Reset corrections</button>
          <button type="button" id="save-mask">Download mask PNG</button>
          <button type="button" class="secondary" id="save-summary">Download report</button>
        </div>
        <p class="status" role="status" id="road-status"></p>
        <p class="note">Check shadows and road markings manually. Uploads stay on this device. Exported masks are at the working image resolution.</p>
      </section>
    </div>
  `);
  const canvas = root.querySelector('#road');
  const context = canvas.getContext('2d', {willReadFrequently: true});
  const threshold = root.querySelector('#threshold');
  const area = root.querySelector('#area');
  const overlay = root.querySelector('#overlay');
  const status = root.querySelector('#road-status');
  const input = root.querySelector('#road-file');
  const brushMode = root.querySelector('#brush-mode');
  const brushSize = root.querySelector('#brush-size');
  let original, mask, labels, last;
  let fileName = 'sample-road';
  let revision = 0;

  function render(recalculate = false) {
    const {width, height, data} = original;
    if (recalculate) {
      const candidates = darkRegions(data, width, height, Number(threshold.value), Number(area.value));
      mask = candidates.mask;
    }
    const preview = new ImageData(new Uint8ClampedArray(data), width, height);
    let covered = 0;
    for (let index = 0; index < mask.length; index++) {
      if (labels[index] === 2 || (!labels[index] && !mask[index])) continue;
      covered++;
      if (!overlay.checked) continue;
      const at = index * 4;
      preview.data[at] = (preview.data[at] + 255) / 2;
      preview.data[at + 1] = (preview.data[at + 1] + 135) / 2;
      preview.data[at + 2] = (preview.data[at + 2] + 78) / 2;
    }
    context.putImageData(preview, 0, 0);
    root.querySelector('#threshold-label').value = threshold.value + ' / 255';
    root.querySelector('#area-label').value = area.value + ' px';
    status.textContent = covered.toLocaleString() + ' marked pixels · ' + (covered / (width * height) * 100).toFixed(2) + '% of image';
  }

  function loadCanvas(name) {
    fileName = name;
    original = context.getImageData(0, 0, canvas.width, canvas.height);
    labels = new Uint8Array(canvas.width * canvas.height);
    last = undefined;
    render(true);
  }

  function brush(x, y) {
    const radius = Number(brushSize.value);
    const kind = brushMode.value === 'paint' ? 1 : 2;
    for (let row = Math.max(0, y - radius); row < Math.min(canvas.height, y + radius + 1); row++) {
      for (let col = Math.max(0, x - radius); col < Math.min(canvas.width, x + radius + 1); col++) {
        if ((col - x) ** 2 + (row - y) ** 2 <= radius ** 2) labels[row * canvas.width + col] = kind;
      }
    }
  }

  function stroke(event) {
    if (!last) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - rect.left) * canvas.width / rect.width);
    const y = Math.floor((event.clientY - rect.top) * canvas.height / rect.height);
    const steps = Math.max(1, Math.ceil(Math.hypot(x - last.x, y - last.y) / 3));
    for (let i = 1; i <= steps; i++) brush(Math.round(last.x + (x - last.x) * i / steps), Math.round(last.y + (y - last.y) * i / steps));
    last = {x, y};
    render();
  }

  canvas.addEventListener('pointerdown', event => {
    if (!brushMode.value || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const rect = canvas.getBoundingClientRect();
    last = {
      x: Math.floor((event.clientX - rect.left) * canvas.width / rect.width),
      y: Math.floor((event.clientY - rect.top) * canvas.height / rect.height),
    };
    overlay.checked = true;
    stroke(event);
  });
  canvas.addEventListener('pointermove', stroke);
  canvas.addEventListener('lostpointercapture', () => { last = undefined; });
  brushMode.addEventListener('change', () => {
    canvas.style.touchAction = brushMode.value ? 'none' : 'auto';
    canvas.style.cursor = brushMode.value ? 'crosshair' : 'default';
  });

  function download(blob, suffix) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), {href: url, download: fileName.replace(/\.[^.]+$/, '') + suffix});
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function maskOutput() {
    const output = new Uint8Array(mask.length);
    for (let i = 0; i < output.length; i++) output[i] = Number(labels[i] === 1 || (!labels[i] && mask[i]));
    return output;
  }

  root.querySelector('#reset-mask').addEventListener('click', () => {
    labels.fill(0);
    render();
  });
  root.querySelector('#save-mask').addEventListener('click', () => {
    const output = document.createElement('canvas');
    output.width = canvas.width;
    output.height = canvas.height;
    const ctx = output.getContext('2d');
    const bitmap = ctx.createImageData(output.width, output.height);
    maskOutput().forEach((isMarked, index) => {
      const at = index * 4;
      const value = isMarked * 255;
      bitmap.data.set([value, value, value, 255], at);
    });
    ctx.putImageData(bitmap, 0, 0);
    output.toBlob(blob => download(blob, '-mask.png'), 'image/png');
  });
  root.querySelector('#save-summary').addEventListener('click', () => {
    const markedPixels = maskOutput().reduce((sum, value) => sum + value, 0);
    const report = {
      fileName, width: canvas.width, height: canvas.height, markedPixels,
      markedFraction: markedPixels / mask.length, brightnessThreshold: Number(threshold.value),
      minimumRegionPixels: Number(area.value),
      correctedPixels: labels.reduce((sum, value) => sum + Number(Boolean(value)), 0),
    };
    download(new Blob([JSON.stringify(report, null, 2)], {type:'application/json'}), '-report.json');
  });

  function useSample() {
    revision++;
    input.value = '';
    canvas.width = 640;
    canvas.height = 360;
    demoRoad(context, canvas.width, canvas.height);
    loadCanvas('sample-road');
  }

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const request = ++revision;
    try {
      if (file.size > 8000000) throw new Error('Choose an image up to 8 MB.');
      const bitmap = await createImageBitmap(file);
      try {
        if (request !== revision) return;
        const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        loadCanvas(file.name);
      } finally {
        bitmap.close();
      }
    } catch (error) {
      if (request === revision) status.textContent = error.message;
    }
  });
  for (const control of [threshold, area]) control.addEventListener('input', () => render(true));
  overlay.addEventListener('input', () => render());
  root.querySelector('#road-demo').addEventListener('click', useSample);
  useSample();
  return () => { revision++; };
}

