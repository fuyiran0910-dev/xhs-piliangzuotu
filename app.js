const EXPORT_SIZES = {
  "3:4": { width: 1080, height: 1440 },
  "4:5": { width: 1080, height: 1350 },
  "1:1": { width: 1080, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
};

const state = {
  view: "cover",
  templateMode: "manual",
  template: null,
  coverResults: [],
  activeCoverId: null,
  collageImages: [],
  collageResults: [],
  documentJobs: [],
  documentResults: [],
  templates: [],
};

const $ = (id) => document.getElementById(id);

function makeId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char];
  });
}

const els = {
  navItems: [...document.querySelectorAll(".nav-item")],
  viewTitle: $("viewTitle"),
  viewSubtitle: $("viewSubtitle"),
  downloadActive: $("downloadActive"),
  coverView: $("coverView"),
  collageView: $("collageView"),
  documentsView: $("documentsView"),
  templatesView: $("templatesView"),
  templateInput: $("templateInput"),
  templateCanvas: $("templateCanvas"),
  modeBadge: $("modeBadge"),
  textBoxCount: $("textBoxCount"),
  templateStatus: $("templateStatus"),
  coverPrompt: $("coverPrompt"),
  coverCount: $("coverCount"),
  coverRatio: $("coverRatio"),
  seedreamImageUrl: $("seedreamImageUrl"),
  seedreamStatus: $("seedreamStatus"),
  generateCovers: $("generateCovers"),
  coverResults: $("coverResults"),
  downloadAllCovers: $("downloadAllCovers"),
  activeTitle: $("activeTitle"),
  activeSubtitle: $("activeSubtitle"),
  activeColor: $("activeColor"),
  activeAccent: $("activeAccent"),
  applyTextEdits: $("applyTextEdits"),
  collageInput: $("collageInput"),
  collageType: $("collageType"),
  collageRatio: $("collageRatio"),
  collageTitleEnabled: $("collageTitleEnabled"),
  collageTitle: $("collageTitle"),
  collageLayout: $("collageLayout"),
  collageOrder: $("collageOrder"),
  collageGap: $("collageGap"),
  collageBorder: $("collageBorder"),
  collageRadius: $("collageRadius"),
  collageBg: $("collageBg"),
  collageStatus: $("collageStatus"),
  generateCollages: $("generateCollages"),
  collageResults: $("collageResults"),
  downloadAllCollages: $("downloadAllCollages"),
  saveCollagesToFolder: $("saveCollagesToFolder"),
  documentInput: $("documentInput"),
  documentMode: $("documentMode"),
  documentRatio: $("documentRatio"),
  documentScale: $("documentScale"),
  documentFormat: $("documentFormat"),
  documentNameType: $("documentNameType"),
  documentStartPage: $("documentStartPage"),
  documentEndPage: $("documentEndPage"),
  documentBg: $("documentBg"),
  documentWatermarkEnabled: $("documentWatermarkEnabled"),
  documentWatermarkPreset: $("documentWatermarkPreset"),
  documentWatermarkStrength: $("documentWatermarkStrength"),
  documentWatermarkX: $("documentWatermarkX"),
  documentWatermarkY: $("documentWatermarkY"),
  documentWatermarkWidth: $("documentWatermarkWidth"),
  documentWatermarkHeight: $("documentWatermarkHeight"),
  documentWatermarkStatus: $("documentWatermarkStatus"),
  selectAllDocumentPages: $("selectAllDocumentPages"),
  selectOddDocumentPages: $("selectOddDocumentPages"),
  selectEvenDocumentPages: $("selectEvenDocumentPages"),
  renderDocuments: $("renderDocuments"),
  documentPages: $("documentPages"),
  documentStats: $("documentStats"),
  documentPipeline: $("documentPipeline"),
  selectedDocumentCount: $("selectedDocumentCount"),
  documentStatus: $("documentStatus"),
  downloadAllDocuments: $("downloadAllDocuments"),
  saveDocumentsToFolder: $("saveDocumentsToFolder"),
  documentResultCount: $("documentResultCount"),
  documentResults: $("documentResults"),
  templateList: $("templateList"),
  templateCount: $("templateCount"),
  templateLibraryInput: $("templateLibraryInput"),
  templateFolderInput: $("templateFolderInput"),
  templateLibraryStatus: $("templateLibraryStatus"),
};

if (globalThis.pdfjsLib) {
  globalThis.pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdfjs/pdf.worker.min.mjs";
}

function setView(view) {
  state.view = view;
  els.navItems.forEach((item) => item.classList.toggle("active", item.dataset.view === view));
  els.coverView.classList.toggle("active", view === "cover");
  els.collageView.classList.toggle("active", view === "collage");
  els.documentsView.classList.toggle("active", view === "documents");
  els.templatesView.classList.toggle("active", view === "templates");

  const labels = {
    cover: ["封面生成", "输入参考模板 URL 和新文案，直接生成成品封面。"],
    collage: ["拼图生成", "本地上传图片，按小红书比例合成目录页或内容页。"],
    documents: ["文档转图片", "PDF 本地按页导出，Word / PPT 通过转换链路进入同一流程。"],
    templates: ["模板库", "查看已上传模板和本地预览。"],
  };
  els.viewTitle.textContent = labels[view][0];
  els.viewSubtitle.textContent = labels[view][1];
  updateGlobalDownloadButton();
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, url, file });
    image.onerror = reject;
    image.src = url;
  });
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `请求失败：${response.status}`);
  }
  return data;
}

function getExportSize(ratio) {
  return EXPORT_SIZES[ratio] || EXPORT_SIZES["3:4"];
}

function getTemplateTextBoxes(width, height) {
  return [
    {
      id: "main_title",
      role: "main_title",
      x: Math.round(width * 0.12),
      y: Math.round(height * 0.28),
      width: Math.round(width * 0.76),
      height: Math.round(height * 0.15),
      align: "center",
    },
    {
      id: "subtitle",
      role: "subtitle",
      x: Math.round(width * 0.18),
      y: Math.round(height * 0.46),
      width: Math.round(width * 0.64),
      height: Math.round(height * 0.07),
      align: "center",
    },
  ];
}

function drawImageCover(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const sw = width / scale;
  const sh = height / scale;
  const sx = (image.width - sw) / 2;
  const sy = (image.height - sh) / 2;
  ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height);
}

function fillMaskedTextAreas(ctx, boxes, canvasWidth, canvasHeight) {
  boxes.forEach((box) => {
    const pad = Math.round(Math.min(box.width, box.height) * 0.12);
    const x = Math.max(0, box.x - pad);
    const y = Math.max(0, box.y - pad);
    const w = Math.min(canvasWidth - x, box.width + pad * 2);
    const h = Math.min(canvasHeight - y, box.height + pad * 2);
    const sampleX = Math.min(canvasWidth - 1, Math.max(0, x + w / 2));
    const sampleY = Math.min(canvasHeight - 1, Math.max(0, y + h + 18));
    let color = "#f7f3eb";
    try {
      const pixel = ctx.getImageData(sampleX, sampleY, 1, 1).data;
      color = `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
    } catch (error) {
      color = "#f7f3eb";
    }
    ctx.save();
    ctx.filter = "blur(2px)";
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w, h, Math.min(26, h * 0.25));
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = color;
    roundRect(ctx, x + 2, y + 2, Math.max(0, w - 4), Math.max(0, h - 4), Math.min(24, h * 0.22));
    ctx.fill();
  });
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function renderTemplatePreview() {
  const canvas = els.templateCanvas;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#eef1ef";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (!state.template) {
    ctx.fillStyle = "#68716d";
    ctx.font = "16px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("等待上传参考模板", canvas.width / 2, canvas.height / 2);
    return;
  }

  const { image } = state.template;
  drawImageCover(ctx, image, 0, 0, canvas.width, canvas.height);
}

async function createTemplateFromFile(file) {
  const loaded = await loadImageFromFile(file);
  const boxes = getTemplateTextBoxes(loaded.image.width, loaded.image.height);

  return {
    id: makeId(),
    name: file.name.replace(/\.[^.]+$/, "") || "未命名模板",
    fileName: file.name,
    relativePath: file.webkitRelativePath || file.name,
    image: loaded.image,
    referenceUrl: loaded.url,
    analysis: null,
    boxes,
    generationMode: "direct",
    createdAt: new Date().toISOString(),
  };
}

async function importTemplateFiles(files, { activateFirst = false } = {}) {
  const imageFiles = [...files].filter((file) => file.type.startsWith("image/"));
  if (!imageFiles.length) return [];

  imageFiles.sort((a, b) => {
    const left = a.webkitRelativePath || a.name;
    const right = b.webkitRelativePath || b.name;
    return left.localeCompare(right, "zh-CN");
  });

  const imported = [];
  if (els.templateLibraryStatus) {
    els.templateLibraryStatus.textContent = `正在导入 ${imageFiles.length} 个模板...`;
  }

  for (const file of imageFiles) {
    try {
      imported.push(await createTemplateFromFile(file));
    } catch (error) {
      console.error(`Template import failed: ${file.name}`, error);
    }
  }

  if (!imported.length) {
    if (els.templateLibraryStatus) els.templateLibraryStatus.textContent = "导入失败，请换一批图片再试";
    return [];
  }

  state.templates.unshift(...imported);
  if (activateFirst || !state.template) {
    state.template = imported[0];
    els.textBoxCount.textContent = "本地预览";
    els.templateStatus.textContent = "生成需填写 URL";
    setModeBadge("direct");
    renderTemplatePreview();
  }

  renderTemplateList();
  if (els.templateLibraryStatus) {
    const failedCount = imageFiles.length - imported.length;
    els.templateLibraryStatus.textContent = failedCount
      ? `已导入 ${imported.length} 个模板，${failedCount} 个失败`
      : `已导入 ${imported.length} 个模板`;
  }

  return imported;
}

async function handleTemplateUpload(event) {
  const files = event.target.files;
  if (!files?.length) return;

  await importTemplateFiles(files, { activateFirst: true });
  event.target.value = "";
}

function setModeBadge(mode) {
  const labels = {
    good: "可用模板",
    usable: "可用模板",
    poor: "低优先级",
    direct: "直出模式",
  };
  els.modeBadge.className = `badge ${mode || "muted"}`;
  els.modeBadge.textContent = labels[mode] || "等待上传";
}

function getPromptParts(prompt) {
  const clean = prompt.trim().replace(/\s+/g, " ");
  if (!clean) return ["小红书资料封面", "学习资料"];
  const tokens = clean.split(" ");
  const title = tokens.slice(0, 2).join(" ") || clean;
  const subtitle = tokens.slice(2).join(" ") || "资料整理";
  return [title, subtitle];
}

function makeVariants(prompt, count) {
  const [title, subtitle] = getPromptParts(prompt);
  const titleTemplates = [
    title,
    `${title}\n重点整理`,
    `${title}\n衔接讲义`,
    `${title}\n必刷资料`,
    `${title}\n知识清单`,
    `${title}\n提分笔记`,
  ];
  const accents = ["#e64a19", "#cc3d2b", "#2f6f9f", "#2f8a62", "#9b4dca", "#c7791f"];
  return Array.from({ length: count }, (_, index) => ({
    id: makeId(),
    title: titleTemplates[index % titleTemplates.length],
    subtitle,
    color: index % 3 === 0 ? "#111111" : "#222724",
    accent: accents[index % accents.length],
    orderSwapped: index % 4 === 2,
    status: "ready",
  }));
}

function fitText(ctx, text, maxWidth, maxHeight, startSize, minSize, lineHeightRatio) {
  let fontSize = startSize;
  let lines = [];
  while (fontSize >= minSize) {
    ctx.font = `700 ${fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    lines = wrapText(ctx, text, maxWidth);
    const totalHeight = lines.length * fontSize * lineHeightRatio;
    if (totalHeight <= maxHeight && lines.every((line) => ctx.measureText(line).width <= maxWidth)) {
      return { fontSize, lines };
    }
    fontSize -= 2;
  }
  return { fontSize: minSize, lines: wrapText(ctx, text, maxWidth).slice(0, Math.max(1, Math.floor(maxHeight / (minSize * lineHeightRatio)))) };
}

function wrapText(ctx, text, maxWidth) {
  const hardLines = String(text).split("\n");
  const result = [];
  hardLines.forEach((line) => {
    let current = "";
    [...line].forEach((char) => {
      const next = current + char;
      if (ctx.measureText(next).width > maxWidth && current) {
        result.push(current);
        current = char;
      } else {
        current = next;
      }
    });
    if (current) result.push(current);
  });
  return result.length ? result : [""];
}

function renderCoverCanvas(variant, ratio) {
  const size = getExportSize(ratio);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  const image = state.template.cleanBackgroundImage || state.template.image;
  const scaleX = size.width / image.width;
  const scaleY = size.height / image.height;

  drawImageCover(ctx, image, 0, 0, size.width, size.height);
  const sourceImage = state.template.image;
  const boxes = state.template.boxes.map((box) => ({
    ...box,
    x: box.x * (size.width / sourceImage.width),
    y: box.y * (size.height / sourceImage.height),
    width: box.width * (size.width / sourceImage.width),
    height: box.height * (size.height / sourceImage.height),
  }));
  if (!state.template.cleanBackgroundImage) {
    fillMaskedTextAreas(ctx, boxes, size.width, size.height);
  }

  const titleBox = boxes[0];
  const subtitleBox = boxes[1];
  const titleText = variant.orderSwapped ? variant.subtitle : variant.title;
  const subtitleText = variant.orderSwapped ? variant.title.replace(/\n/g, " ") : variant.subtitle;

  drawTextLayer(ctx, titleText, titleBox, variant.color, Math.round(size.height * 0.055), 0.98, "bold");
  drawTextLayer(ctx, subtitleText, subtitleBox, variant.accent, Math.round(size.height * 0.032), 1.05, "600");
  return canvas;
}

function drawTextLayer(ctx, text, box, color, startSize, lineHeightRatio, weight) {
  ctx.save();
  ctx.textAlign = box.align || "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(255,255,255,0.72)";
  ctx.shadowBlur = 8;
  const fit = fitText(ctx, text, box.width, box.height, startSize, Math.max(18, startSize * 0.52), lineHeightRatio);
  ctx.font = `${weight} ${fit.fontSize}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
  const lineHeight = fit.fontSize * lineHeightRatio;
  const startY = box.y + box.height / 2 - ((fit.lines.length - 1) * lineHeight) / 2;
  const x = box.align === "left" ? box.x : box.x + box.width / 2;
  fit.lines.forEach((line, index) => {
    ctx.fillText(line, x, startY + index * lineHeight);
  });
  ctx.restore();
}

async function generateCovers() {
  await generateSeedreamCovers();
}

async function generateSeedreamCovers() {
  const imageUrl = els.seedreamImageUrl.value.trim();
  if (!imageUrl) {
    els.seedreamStatus.textContent = "请先填写可公网访问的参考模板图片 URL。";
    els.seedreamStatus.classList.add("error");
    return;
  }

  const count = Math.min(10, Math.max(1, Number(els.coverCount.value) || 1));
  els.generateCovers.disabled = true;
  els.generateCovers.textContent = "火山生成中";
  els.seedreamStatus.textContent = "正在调用 doubao-seedream-5-0-260128...";
  els.seedreamStatus.classList.remove("error");

  try {
    const response = await postJson("/api/seedream-generate", {
      imageUrl,
      prompt: els.coverPrompt.value,
      maxImages: count,
      size: "2K",
      watermark: false,
    });
    state.coverResults = response.images.map((image, index) => ({
      id: makeId(),
      index,
      title: els.coverPrompt.value,
      subtitle: "Seedream 生成",
      color: "#111111",
      accent: "#cc3d2b",
      fileName: `A${String(index + 1).padStart(3, "0")}.png`,
      dataUrl: image.dataUrl || image.url,
      remoteUrl: image.url || "",
      status: "seedream",
    }));
    state.activeCoverId = state.coverResults[0]?.id || null;
    renderCoverResults();
    syncActiveEditor();
    updateGlobalDownloadButton();
    els.seedreamStatus.textContent = `火山生成完成：${state.coverResults.length} 张`;
  } catch (error) {
    els.seedreamStatus.textContent = error.message || "火山生成失败";
    els.seedreamStatus.classList.add("error");
  } finally {
    els.generateCovers.disabled = false;
    els.generateCovers.textContent = "根据模板生成成品图";
  }
}

function renderCoverResults() {
  if (!state.coverResults.length) {
    els.coverResults.className = "result-grid empty-state";
    els.coverResults.textContent = "上传模板后生成封面";
    els.downloadAllCovers.disabled = true;
    return;
  }
  els.coverResults.className = "result-grid";
  els.coverResults.innerHTML = "";
  state.coverResults.forEach((result) => {
    const card = document.createElement("article");
    card.className = `result-card${result.id === state.activeCoverId ? " selected" : ""}`;
    card.innerHTML = `
      <img class="thumb" src="${result.dataUrl}" alt="${result.fileName}" />
      <div class="result-meta">
        <strong>${result.fileName}</strong>
        <button class="secondary-action" type="button" data-select-cover="${result.id}">编辑</button>
        <button class="secondary-action" type="button" data-download-cover="${result.id}">下载</button>
      </div>
    `;
    els.coverResults.appendChild(card);
  });
  els.downloadAllCovers.disabled = false;
}

function getActiveCover() {
  return state.coverResults.find((result) => result.id === state.activeCoverId) || null;
}

function syncActiveEditor() {
  const active = getActiveCover();
  const disabled = !active || active.status === "seedream";
  [els.activeTitle, els.activeSubtitle, els.activeColor, els.activeAccent, els.applyTextEdits].forEach((el) => {
    el.disabled = disabled;
  });
  if (!active) {
    els.activeTitle.value = "";
    els.activeSubtitle.value = "";
    return;
  }
  els.activeTitle.value = active.title;
  els.activeSubtitle.value = active.subtitle;
  els.activeColor.value = active.color;
  els.activeAccent.value = active.accent;
}

function applyTextEdits() {
  const active = getActiveCover();
  if (!active || active.status === "seedream") return;
  active.title = els.activeTitle.value;
  active.subtitle = els.activeSubtitle.value;
  active.color = els.activeColor.value;
  active.accent = els.activeAccent.value;
  const canvas = renderCoverCanvas(active, els.coverRatio.value);
  active.dataUrl = canvas.toDataURL("image/png");
  renderCoverResults();
}

async function handleCollageUpload(event) {
  const files = [...(event.target.files || [])].slice(0, 50);
  if (!files.length) return;

  els.collageStatus.className = "badge muted";
  els.collageStatus.textContent = `正在读取 ${files.length} 张`;
  try {
    state.collageImages = await Promise.all(files.map(loadImageFromFile));
    els.generateCollages.disabled = false;
    generateCollages();
  } catch (error) {
    state.collageImages = [];
    state.collageResults = [];
    els.generateCollages.disabled = true;
    els.collageStatus.className = "badge poor";
    els.collageStatus.textContent = "图片读取失败";
    renderCollageResults("部分图片无法读取，请换成 JPG、PNG 或 WEBP 后重试");
  } finally {
    event.target.value = "";
  }
}

function getLayout(layout) {
  if (layout === "2v") return { rows: 2, cols: 1, count: 2 };
  if (layout === "2h") return { rows: 1, cols: 2, count: 2 };
  if (layout === "6") return { rows: 3, cols: 2, count: 6 };
  if (layout === "9") return { rows: 3, cols: 3, count: 9 };
  return { rows: 2, cols: 2, count: 4 };
}

function generateCollages() {
  if (!state.collageImages.length) {
    els.collageStatus.className = "badge muted";
    els.collageStatus.textContent = "等待上传";
    renderCollageResults();
    return;
  }

  const layout = getLayout(els.collageLayout.value);
  const sourceImages = els.collageOrder.value === "random" ? shuffleItems(state.collageImages) : [...state.collageImages];
  const groups = [];
  for (let i = 0; i < sourceImages.length && groups.length < 10; i += layout.count) {
    groups.push(sourceImages.slice(i, i + layout.count));
  }
  state.collageResults = groups.map((group, index) => {
    const canvas = renderCollageCanvas(group, layout);
    return {
      id: makeId(),
      fileName: `${els.collageType.value}${String(index + 1).padStart(3, "0")}.png`,
      dataUrl: canvas.toDataURL("image/png"),
    };
  });
  els.collageStatus.className = "badge direct";
  els.collageStatus.textContent = `${sourceImages.length} 张 · ${state.collageResults.length} 组`;
  renderCollageResults();
  updateGlobalDownloadButton();
}

function shuffleItems(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function syncCollageTitleControls() {
  const enabled = els.collageTitleEnabled.checked;
  els.collageTitle.disabled = !enabled;
  if (!enabled) {
    if (Number(els.collageBorder.value) > 8) els.collageBorder.value = 0;
    if (Number(els.collageGap.value) > 8) els.collageGap.value = 0;
    if (Number(els.collageRadius.value) > 8) els.collageRadius.value = 0;
  } else {
    if (Number(els.collageBorder.value) === 0) els.collageBorder.value = 32;
    if (Number(els.collageGap.value) === 0) els.collageGap.value = 24;
    if (Number(els.collageRadius.value) === 0) els.collageRadius.value = 22;
  }
}

function renderCollageCanvas(group, layout) {
  const size = getExportSize(els.collageRatio.value);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  const gap = Number(els.collageGap.value) || 0;
  const border = Math.max(0, Number(els.collageBorder.value) || 0);
  const radius = Number(els.collageRadius.value) || 0;
  const hasTitle = els.collageTitleEnabled.checked && els.collageTitle.value.trim();
  const titleHeight = hasTitle ? Math.round(size.height * 0.105) : 0;
  const titleGap = hasTitle ? Math.round(size.height * 0.012) : 0;
  ctx.fillStyle = els.collageBg.value;
  ctx.fillRect(0, 0, size.width, size.height);

  if (hasTitle) {
    ctx.fillStyle = "#1f2623";
    ctx.font = `700 ${Math.round(size.height * 0.034)}px "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(els.collageTitle.value.trim(), size.width / 2, border + titleHeight / 2);
  }

  const gridX = border;
  const gridY = border + titleHeight + titleGap;
  const gridW = size.width - border * 2;
  const gridH = size.height - gridY - border;
  const cellW = (gridW - gap * (layout.cols - 1)) / layout.cols;
  const cellH = (gridH - gap * (layout.rows - 1)) / layout.rows;

  group.forEach((item, index) => {
    const row = Math.floor(index / layout.cols);
    const col = index % layout.cols;
    const x = gridX + col * (cellW + gap);
    const y = gridY + row * (cellH + gap);
    ctx.save();
    roundRect(ctx, x, y, cellW, cellH, radius);
    ctx.clip();
    drawImageCover(ctx, item.image, x, y, cellW, cellH);
    ctx.restore();
  });
  return canvas;
}

function renderCollageResults(emptyMessage = "上传图片后自动生成拼图") {
  if (!state.collageResults.length) {
    els.collageResults.className = "result-grid empty-state";
    els.collageResults.textContent = emptyMessage;
    els.downloadAllCollages.disabled = true;
    els.saveCollagesToFolder.disabled = true;
    updateGlobalDownloadButton();
    return;
  }
  els.collageResults.className = "result-grid";
  els.collageResults.innerHTML = "";
  state.collageResults.forEach((result) => {
    const card = document.createElement("article");
    card.className = "result-card";
    card.innerHTML = `
      <img class="thumb" src="${result.dataUrl}" alt="${result.fileName}" />
      <div class="result-meta">
        <strong>${result.fileName}</strong>
        <button class="secondary-action" type="button" data-download-collage="${result.id}">下载</button>
      </div>
    `;
    els.collageResults.appendChild(card);
  });
  els.downloadAllCollages.disabled = false;
  els.saveCollagesToFolder.disabled = false;
}

function getConvertibleDocumentType(file) {
  return (
    {
      ".doc": "word",
      ".docx": "word",
      ".ppt": "ppt",
      ".pptx": "ppt",
    }[`.${file.name.split(".").pop()?.toLowerCase()}`] ||
    {
      "application/msword": "word",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "word",
      "application/vnd.ms-powerpoint": "ppt",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": "ppt",
    }[file.type] ||
    null
  );
}

function isPdf(file) {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

function dataUrlToArrayBuffer(dataUrl) {
  const base64 = String(dataUrl || "").split(",")[1] || "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

async function convertDocumentFile(file) {
  const form = new FormData();
  form.append("file", file, file.name);
  const response = await fetch("/api/convert-document", {
    method: "POST",
    body: form,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `文档转 PDF 失败：${response.status}`);
  }
  return data;
}

async function createPdfJobFromBuffer({ buffer, file, name, type = "pdf", message = "可导出" }) {
  if (!globalThis.pdfjsLib) {
    return {
      id: makeId(),
      type,
      file,
      name,
      pages: [],
      status: "failed",
      message: "PDF.js 未加载，无法在本地渲染 PDF",
    };
  }

  const pdf = await globalThis.pdfjsLib.getDocument({ data: buffer }).promise;
  const job = {
    id: makeId(),
    type,
    file,
    name,
    pdf,
    pages: [],
    status: "ready",
    message,
  };
  const pageLimit = Math.min(pdf.numPages, 100);
  for (let pageNumber = 1; pageNumber <= pageLimit; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const viewport = page.getViewport({ scale: 0.22 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    job.pages.push({
      id: `${job.id}_${pageNumber}`,
      jobId: job.id,
      pageNumber,
      selected: true,
      thumbUrl: canvas.toDataURL("image/png"),
    });
  }
  return job;
}

async function handleDocumentUpload(event) {
  const files = [...(event.target.files || [])].slice(0, 10);
  state.documentJobs = [];
  state.documentResults = [];
  els.documentStatus.textContent = files.length ? "读取中" : "未开始";
  renderDocumentResults();

  for (const file of files) {
    const convertibleType = getConvertibleDocumentType(file);
    if (convertibleType) {
      els.documentStatus.textContent = `转换中：${file.name}`;
      try {
        const converted = await convertDocumentFile(file);
        const buffer = dataUrlToArrayBuffer(converted.pdfDataUrl);
        const job = await createPdfJobFromBuffer({
          buffer,
          file,
          name: file.name,
          type: convertibleType,
          message: `已自动转为 ${converted.fileName || "PDF"}`,
        });
        job.convertedPdfName = converted.fileName;
        state.documentJobs.push(job);
      } catch (error) {
        state.documentJobs.push({
          id: makeId(),
          type: convertibleType,
          file,
          name: file.name,
          pages: [],
          status: "failed",
          message: error?.message || "文档转 PDF 失败",
        });
      }
      continue;
    }

    if (!isPdf(file)) {
      state.documentJobs.push({
        id: makeId(),
        type: "unknown",
        file,
        name: file.name,
        pages: [],
        status: "unsupported",
        message: "暂只支持 PDF、DOC、DOCX、PPT 和 PPTX",
      });
      continue;
    }

    try {
      const buffer = await file.arrayBuffer();
      state.documentJobs.push(await createPdfJobFromBuffer({ buffer, file, name: file.name }));
    } catch (error) {
      state.documentJobs.push({
        id: makeId(),
        type: "pdf",
        file,
        name: file.name,
        pages: [],
        status: "failed",
        message: error?.message || "PDF 读取失败",
      });
    }
  }

  syncDocumentRange();
  renderDocumentPages();
  updateDocumentControls();
  updateGlobalDownloadButton();
}

function getReadyDocumentPages() {
  return state.documentJobs.flatMap((job) => job.pages.map((page) => ({ ...page, job })));
}

function getSelectedDocumentPages() {
  return getReadyDocumentPages().filter((item) => item.selected);
}

function syncDocumentRange() {
  const totalPages = getReadyDocumentPages().length;
  els.documentStartPage.max = String(Math.max(1, totalPages));
  els.documentEndPage.max = String(Math.max(1, totalPages));
  els.documentEndPage.value = String(Math.max(1, totalPages));
}

function updateDocumentControls() {
  const pages = getReadyDocumentPages();
  const selected = pages.filter((page) => page.selected).length;
  const hasPages = pages.length > 0;
  const hasConvertedOffice = state.documentJobs.some((job) => job.type === "word" || job.type === "ppt");
  const failed = state.documentJobs.filter((job) => job.status === "failed" || job.status === "unsupported").length;

  els.renderDocuments.disabled = selected === 0;
  els.selectAllDocumentPages.disabled = !hasPages;
  els.selectOddDocumentPages.disabled = !hasPages;
  els.selectEvenDocumentPages.disabled = !hasPages;
  els.downloadAllDocuments.disabled = state.documentResults.length === 0;
  els.saveDocumentsToFolder.disabled = state.documentResults.length === 0;
  els.documentStats.textContent = hasPages ? `${selected}/${pages.length} 页` : state.documentJobs.length ? `${state.documentJobs.length} 个文件` : "等待上传";
  els.selectedDocumentCount.textContent = String(selected);
  els.documentPipeline.textContent = hasConvertedOffice ? "LibreOffice 转 PDF + PDF.js 渲染" : "PDF.js 本地渲染";
  updateWatermarkStatus();
  if (!state.documentJobs.length) {
    els.documentStatus.textContent = "未开始";
  } else if (state.documentResults.length) {
    els.documentStatus.textContent = `完成 ${state.documentResults.length} 张`;
  } else if (failed) {
    els.documentStatus.textContent = `${failed} 个文件不可处理`;
  } else {
    els.documentStatus.textContent = "已就绪";
  }
}

function getWatermarkRegion() {
  const x = Math.min(100, Math.max(0, Number(els.documentWatermarkX.value) || 0));
  const y = Math.min(100, Math.max(0, Number(els.documentWatermarkY.value) || 0));
  const width = Math.min(100 - x, Math.max(1, Number(els.documentWatermarkWidth.value) || 1));
  const height = Math.min(100 - y, Math.max(1, Number(els.documentWatermarkHeight.value) || 1));
  return { x, y, width, height };
}

function setWatermarkPreset(preset) {
  const presets = {
    bottom: { x: 0, y: 84, width: 100, height: 12 },
    topRight: { x: 62, y: 0, width: 36, height: 12 },
    center: { x: 18, y: 38, width: 64, height: 24 },
  };
  const region = presets[preset];
  if (!region) return;
  els.documentWatermarkX.value = region.x;
  els.documentWatermarkY.value = region.y;
  els.documentWatermarkWidth.value = region.width;
  els.documentWatermarkHeight.value = region.height;
}

function updateWatermarkStatus() {
  if (!els.documentWatermarkEnabled.checked) {
    els.documentWatermarkStatus.textContent = "仅在生成页面图片时处理，适合固定位置浅色水印。";
    return;
  }
  const region = getWatermarkRegion();
  els.documentWatermarkStatus.textContent = `已启用：X ${region.x}% / Y ${region.y}% / 宽 ${region.width}% / 高 ${region.height}%`;
}

function renderDocumentPages() {
  const pages = getReadyDocumentPages();
  const blockedJobs = state.documentJobs.filter((job) => job.status !== "ready");
  els.documentPages.innerHTML = "";

  if (!pages.length && !blockedJobs.length) {
    els.documentPages.className = "document-pages empty-state";
    els.documentPages.textContent = "上传 PDF / Word / PPT 后显示页面缩略图";
    updateDocumentControls();
    return;
  }

  els.documentPages.className = "document-pages";
  pages.forEach(({ job, ...page }, index) => {
    const card = document.createElement("article");
    card.className = `page-card${page.selected ? " selected" : ""}`;
    const region = getWatermarkRegion();
    const overlay = els.documentWatermarkEnabled.checked
      ? `<span class="watermark-region-preview" style="left:${region.x}%; top:${region.y}%; width:${region.width}%; height:${region.height}%"></span>`
      : "";
    card.innerHTML = `
      <button class="page-toggle" type="button" data-page-id="${page.id}">
        <span class="page-thumb-wrap">
          <img src="${page.thumbUrl}" alt="${job.name} 第 ${page.pageNumber} 页" />
          ${overlay}
        </span>
        <span>${index + 1}. ${job.name.replace(/\.[^.]+$/, "")} / P${page.pageNumber}</span>
      </button>
    `;
    els.documentPages.appendChild(card);
  });

  blockedJobs.forEach((job) => {
    const card = document.createElement("article");
    card.className = "page-card blocked";
    card.innerHTML = `
      <div class="blocked-page">
        <strong>${job.name}</strong>
        <span>${job.message}</span>
      </div>
    `;
    els.documentPages.appendChild(card);
  });

  updateDocumentControls();
}

function setDocumentPageSelection(mode) {
  const pages = getReadyDocumentPages();
  const start = Math.max(1, Number(els.documentStartPage.value) || 1);
  const end = Math.max(start, Number(els.documentEndPage.value) || pages.length || 1);
  pages.forEach((item, index) => {
    const visibleIndex = index + 1;
    const inRange = visibleIndex >= start && visibleIndex <= end;
    const page = state.documentJobs.find((job) => job.id === item.jobId)?.pages.find((target) => target.id === item.id);
    if (!page) return;
    if (mode === "all") page.selected = inRange;
    if (mode === "odd") page.selected = inRange && item.pageNumber % 2 === 1;
    if (mode === "even") page.selected = inRange && item.pageNumber % 2 === 0;
  });
  renderDocumentPages();
}

function toggleDocumentPage(pageId) {
  const page = state.documentJobs.flatMap((job) => job.pages).find((item) => item.id === pageId);
  if (!page) return;
  page.selected = !page.selected;
  renderDocumentPages();
}

async function generateDocumentImages() {
  const selected = getSelectedDocumentPages();
  const capped = selected.slice(0, 200);
  const format = els.documentFormat.value;
  const mime = format === "jpeg" ? "image/jpeg" : "image/png";
  els.documentStatus.textContent = "生成中";
  state.documentResults = [];

  for (let index = 0; index < capped.length; index += 1) {
    const item = capped[index];
    const canvas = await renderDocumentPageCanvas(item);
    state.documentResults.push({
      id: makeId(),
      fileName: makeDocumentFileName(index + 1, format),
      format,
      dataUrl: canvas.toDataURL(mime, format === "jpeg" ? 0.92 : undefined),
    });
  }

  els.documentStatus.textContent = `完成 ${state.documentResults.length} 张`;
  renderDocumentResults();
  updateDocumentControls();
  updateGlobalDownloadButton();
}

async function renderDocumentPageCanvas(item) {
  const scale = Math.min(3, Math.max(1, Number(els.documentScale.value) || 2));
  const page = await item.job.pdf.getPage(item.pageNumber);
  const viewport = page.getViewport({ scale });
  const pageCanvas = document.createElement("canvas");
  pageCanvas.width = Math.max(1, Math.round(viewport.width));
  pageCanvas.height = Math.max(1, Math.round(viewport.height));
  await page.render({ canvasContext: pageCanvas.getContext("2d"), viewport }).promise;
  if (els.documentWatermarkEnabled.checked) {
    repairWatermarkRegion(pageCanvas, getWatermarkRegion(), els.documentWatermarkStrength.value);
  }

  if (els.documentMode.value === "original") return pageCanvas;

  const size = getExportSize(els.documentRatio.value);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = els.documentBg.value;
  ctx.fillRect(0, 0, size.width, size.height);
  const margin = Math.round(size.width * 0.055);
  const scaleToFit = Math.min((size.width - margin * 2) / pageCanvas.width, (size.height - margin * 2) / pageCanvas.height);
  const drawW = pageCanvas.width * scaleToFit;
  const drawH = pageCanvas.height * scaleToFit;
  const x = (size.width - drawW) / 2;
  const y = (size.height - drawH) / 2;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(31, 38, 35, 0.18)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  roundRect(ctx, x, y, drawW, drawH, 6);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.drawImage(pageCanvas, x, y, drawW, drawH);
  return canvas;
}

function repairWatermarkRegion(canvas, region, strength) {
  const ctx = canvas.getContext("2d");
  const x = Math.round((region.x / 100) * canvas.width);
  const y = Math.round((region.y / 100) * canvas.height);
  const width = Math.round((region.width / 100) * canvas.width);
  const height = Math.round((region.height / 100) * canvas.height);
  if (width <= 0 || height <= 0) return;

  const pad = Math.max(8, Math.round(Math.min(width, height) * 0.2));
  const sx = Math.max(0, x - pad);
  const sy = Math.max(0, y - pad);
  const sw = Math.min(canvas.width - sx, width + pad * 2);
  const sh = Math.min(canvas.height - sy, height + pad * 2);
  const sample = sampleRegionBorderColor(ctx, sx, sy, sw, sh, canvas.width, canvas.height);
  const alpha = { soft: 0.58, medium: 0.74, strong: 0.88 }[strength] || 0.74;
  const blur = { soft: 8, medium: 16, strong: 26 }[strength] || 16;

  const patch = document.createElement("canvas");
  patch.width = sw;
  patch.height = sh;
  const patchCtx = patch.getContext("2d");
  patchCtx.filter = `blur(${blur}px)`;
  patchCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(patch, sx, sy);
  ctx.fillStyle = `rgba(${sample.r}, ${sample.g}, ${sample.b}, ${alpha})`;
  ctx.fillRect(x, y, width, height);
  ctx.restore();
}

function sampleRegionBorderColor(ctx, x, y, width, height, canvasWidth, canvasHeight) {
  const points = [
    [x + width / 2, Math.max(0, y - 4)],
    [x + width / 2, Math.min(canvasHeight - 1, y + height + 4)],
    [Math.max(0, x - 4), y + height / 2],
    [Math.min(canvasWidth - 1, x + width + 4), y + height / 2],
  ];
  const total = points.reduce(
    (sum, [px, py]) => {
      const data = ctx.getImageData(Math.round(px), Math.round(py), 1, 1).data;
      sum.r += data[0];
      sum.g += data[1];
      sum.b += data[2];
      return sum;
    },
    { r: 0, g: 0, b: 0 },
  );
  return {
    r: Math.round(total.r / points.length),
    g: Math.round(total.g / points.length),
    b: Math.round(total.b / points.length),
  };
}

function makeDocumentFileName(index, format) {
  const prefix = els.documentNameType.value === "C" ? "C" : "B";
  const ext = format === "jpeg" ? "jpg" : "png";
  return `${prefix}${String(index).padStart(3, "0")}.${ext}`;
}

function renameDocumentResults() {
  if (!state.documentResults.length) return;
  const format = els.documentFormat.value;
  state.documentResults = state.documentResults.map((result, index) => ({
    ...result,
    fileName: makeDocumentFileName(index + 1, result.format || format),
  }));
  renderDocumentResults();
  updateGlobalDownloadButton();
}

function renderDocumentResults() {
  els.documentResultCount.textContent = `${state.documentResults.length} 张`;
  if (!state.documentResults.length) {
    els.documentResults.className = "result-grid empty-state";
    els.documentResults.textContent = "生成后在这里查看和下载";
    els.downloadAllDocuments.disabled = true;
    els.saveDocumentsToFolder.disabled = true;
    return;
  }
  els.documentResults.className = "result-grid";
  els.documentResults.innerHTML = "";
  state.documentResults.forEach((result) => {
    const card = document.createElement("article");
    card.className = "result-card";
    card.innerHTML = `
      <img class="thumb document-thumb" src="${result.dataUrl}" alt="${result.fileName}" />
      <div class="result-meta">
        <strong>${result.fileName}</strong>
        <button class="secondary-action" type="button" data-download-document="${result.id}">下载</button>
      </div>
    `;
    els.documentResults.appendChild(card);
  });
  els.downloadAllDocuments.disabled = false;
  els.saveDocumentsToFolder.disabled = false;
}

function renderTemplateList() {
  els.templateCount.textContent = `${state.templates.length} 个模板`;
  if (!state.templates.length) {
    els.templateList.className = "template-list empty-state";
    els.templateList.textContent = "上传封面模板后会显示在这里";
    return;
  }
  els.templateList.className = "template-list";
  els.templateList.innerHTML = "";
  state.templates.forEach((template, index) => {
    const card = document.createElement("article");
    card.className = `template-card${state.template?.id === template.id ? " selected" : ""}`;
    const mode = template.generationMode || "direct";
    card.innerHTML = `
      <button class="icon-action template-delete" type="button" data-delete-template="${template.id}" title="删除模板" aria-label="删除 ${escapeHtml(template.name)}">×</button>
      <img class="thumb" src="${template.referenceUrl}" alt="${escapeHtml(template.name)}" />
      <div class="template-meta">
        <strong>${escapeHtml(template.name)}</strong>
        <span class="badge ${mode}">${mode === "direct" ? "直出模式" : mode}</span>
        <div class="template-order">
          <button class="secondary-action" type="button" data-move-template="${template.id}" data-direction="up" ${index === 0 ? "disabled" : ""}>上移</button>
          <button class="secondary-action" type="button" data-move-template="${template.id}" data-direction="down" ${index === state.templates.length - 1 ? "disabled" : ""}>下移</button>
        </div>
        <button class="secondary-action" type="button" data-use-template="${template.id}">使用模板</button>
      </div>
    `;
    els.templateList.appendChild(card);
  });
}

function activateTemplate(template) {
  state.template = template || null;
  if (!state.template) {
    els.textBoxCount.textContent = "未设置";
    els.templateStatus.textContent = "未上传";
    setModeBadge(null);
    renderTemplatePreview();
    return;
  }

  setModeBadge(state.template.generationMode || "direct");
  els.textBoxCount.textContent = "本地预览";
  els.templateStatus.textContent = "生成需填写 URL";
  renderTemplatePreview();
}

function moveTemplate(id, direction) {
  const index = state.templates.findIndex((item) => item.id === id);
  if (index === -1) return;
  const targetIndex = direction === "up" ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= state.templates.length) return;
  const [template] = state.templates.splice(index, 1);
  state.templates.splice(targetIndex, 0, template);
  renderTemplateList();
}

function deleteTemplate(id) {
  const index = state.templates.findIndex((item) => item.id === id);
  if (index === -1) return;
  const [deleted] = state.templates.splice(index, 1);
  if (state.template?.id === deleted.id) {
    activateTemplate(state.templates[index] || state.templates[index - 1] || null);
  }
  renderTemplateList();
}

function downloadDataUrl(dataUrl, fileName) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function dataUrlToBlob(dataUrl) {
  const [header, base64] = String(dataUrl || "").split(",");
  const mime = /data:([^;]+)/.exec(header)?.[1] || "application/octet-stream";
  const binary = atob(base64 || "");
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime });
}

async function saveDocumentResultsToFolder() {
  if (!state.documentResults.length) return;
  if (!window.showDirectoryPicker) {
    alert("当前浏览器不支持选择保存文件夹，将改用默认下载方式。建议用 Chrome 或 Edge 打开本地页面。");
    state.documentResults.forEach((result, index) => setTimeout(() => downloadDataUrl(result.dataUrl, result.fileName), index * 160));
    return;
  }

  try {
    const directory = await window.showDirectoryPicker({ mode: "readwrite" });
    els.documentStatus.textContent = "保存中";
    for (let index = 0; index < state.documentResults.length; index += 1) {
      const result = state.documentResults[index];
      const fileHandle = await directory.getFileHandle(result.fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(dataUrlToBlob(result.dataUrl));
      await writable.close();
      els.documentStatus.textContent = `已保存 ${index + 1}/${state.documentResults.length} 张`;
    }
    els.documentStatus.textContent = `已保存 ${state.documentResults.length} 张`;
  } catch (error) {
    if (error?.name === "AbortError") {
      els.documentStatus.textContent = "已取消保存";
      return;
    }
    els.documentStatus.textContent = "保存失败";
    alert(error?.message || "保存到文件夹失败");
  }
}

async function saveCollageResultsToFolder() {
  if (!state.collageResults.length) return;
  if (!window.showDirectoryPicker) {
    alert("当前浏览器不支持选择保存文件夹，将改用默认下载方式。建议用 Chrome 或 Edge 打开本地页面。");
    state.collageResults.forEach((result, index) => setTimeout(() => downloadDataUrl(result.dataUrl, result.fileName), index * 160));
    return;
  }

  try {
    const directory = await window.showDirectoryPicker({ mode: "readwrite" });
    for (const result of state.collageResults) {
      const fileHandle = await directory.getFileHandle(result.fileName, { create: true });
      const writable = await fileHandle.createWritable();
      await writable.write(dataUrlToBlob(result.dataUrl));
      await writable.close();
    }
  } catch (error) {
    if (error?.name === "AbortError") return;
    alert(error?.message || "保存拼图到文件夹失败");
  }
}

function downloadActive() {
  if (state.view === "cover") {
    const active = getActiveCover();
    if (active) downloadDataUrl(active.dataUrl, active.fileName);
  } else if (state.view === "collage" && state.collageResults[0]) {
    downloadDataUrl(state.collageResults[0].dataUrl, state.collageResults[0].fileName);
  } else if (state.view === "documents" && state.documentResults[0]) {
    downloadDataUrl(state.documentResults[0].dataUrl, state.documentResults[0].fileName);
  }
}

function updateGlobalDownloadButton() {
  const enabled =
    (state.view === "cover" && Boolean(getActiveCover())) ||
    (state.view === "collage" && state.collageResults.length > 0) ||
    (state.view === "documents" && state.documentResults.length > 0);
  els.downloadActive.disabled = !enabled;
}

function bindEvents() {
  els.navItems.forEach((item) => item.addEventListener("click", () => setView(item.dataset.view)));
  document.querySelectorAll("[data-template-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      state.templateMode = button.dataset.templateMode;
      document.querySelectorAll("[data-template-mode]").forEach((item) => item.classList.toggle("selected", item === button));
    });
  });
  els.templateInput.addEventListener("change", handleTemplateUpload);
  [els.templateLibraryInput, els.templateFolderInput].forEach((input) => {
    input.addEventListener("change", async (event) => {
      const files = event.target.files;
      if (!files?.length) return;
      await importTemplateFiles(files, { activateFirst: !state.template });
      event.target.value = "";
    });
  });
  els.generateCovers.addEventListener("click", generateCovers);
  els.applyTextEdits.addEventListener("click", applyTextEdits);
  els.downloadActive.addEventListener("click", downloadActive);
  els.downloadAllCovers.addEventListener("click", () => {
    state.coverResults.forEach((result, index) => setTimeout(() => downloadDataUrl(result.dataUrl, result.fileName), index * 160));
  });
  els.coverResults.addEventListener("click", (event) => {
    const selectId = event.target.dataset.selectCover;
    const downloadId = event.target.dataset.downloadCover;
    if (selectId) {
      state.activeCoverId = selectId;
      renderCoverResults();
      syncActiveEditor();
      updateGlobalDownloadButton();
    }
    if (downloadId) {
      const result = state.coverResults.find((item) => item.id === downloadId);
      if (result) downloadDataUrl(result.dataUrl, result.fileName);
    }
  });
  els.collageInput.addEventListener("change", handleCollageUpload);
  els.collageTitleEnabled.addEventListener("change", syncCollageTitleControls);
  els.generateCollages.addEventListener("click", generateCollages);
  els.downloadAllCollages.addEventListener("click", () => {
    state.collageResults.forEach((result, index) => setTimeout(() => downloadDataUrl(result.dataUrl, result.fileName), index * 160));
  });
  els.saveCollagesToFolder.addEventListener("click", saveCollageResultsToFolder);
  els.collageResults.addEventListener("click", (event) => {
    const id = event.target.dataset.downloadCollage;
    if (!id) return;
    const result = state.collageResults.find((item) => item.id === id);
    if (result) downloadDataUrl(result.dataUrl, result.fileName);
  });
  els.documentInput.addEventListener("change", handleDocumentUpload);
  els.documentNameType.addEventListener("change", renameDocumentResults);
  els.selectAllDocumentPages.addEventListener("click", () => setDocumentPageSelection("all"));
  els.selectOddDocumentPages.addEventListener("click", () => setDocumentPageSelection("odd"));
  els.selectEvenDocumentPages.addEventListener("click", () => setDocumentPageSelection("even"));
  els.renderDocuments.addEventListener("click", generateDocumentImages);
  els.documentWatermarkEnabled.addEventListener("change", () => {
    updateWatermarkStatus();
    renderDocumentPages();
  });
  els.documentWatermarkPreset.addEventListener("change", () => {
    setWatermarkPreset(els.documentWatermarkPreset.value);
    updateWatermarkStatus();
    renderDocumentPages();
  });
  [els.documentWatermarkX, els.documentWatermarkY, els.documentWatermarkWidth, els.documentWatermarkHeight, els.documentWatermarkStrength].forEach((input) => {
    input.addEventListener("change", () => {
      els.documentWatermarkPreset.value = "custom";
      updateWatermarkStatus();
      renderDocumentPages();
    });
  });
  [els.documentStartPage, els.documentEndPage].forEach((input) => input.addEventListener("change", () => setDocumentPageSelection("all")));
  els.documentPages.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page-id]");
    if (button) toggleDocumentPage(button.dataset.pageId);
  });
  els.downloadAllDocuments.addEventListener("click", () => {
    state.documentResults.forEach((result, index) => setTimeout(() => downloadDataUrl(result.dataUrl, result.fileName), index * 160));
  });
  els.saveDocumentsToFolder.addEventListener("click", saveDocumentResultsToFolder);
  els.documentResults.addEventListener("click", (event) => {
    const id = event.target.dataset.downloadDocument;
    if (!id) return;
    const result = state.documentResults.find((item) => item.id === id);
    if (result) downloadDataUrl(result.dataUrl, result.fileName);
  });
  els.templateList.addEventListener("click", (event) => {
    const deleteId = event.target.dataset.deleteTemplate;
    if (deleteId) {
      deleteTemplate(deleteId);
      return;
    }

    const moveId = event.target.dataset.moveTemplate;
    if (moveId) {
      moveTemplate(moveId, event.target.dataset.direction);
      return;
    }

    const id = event.target.dataset.useTemplate;
    if (!id) return;
    const template = state.templates.find((item) => item.id === id);
    if (!template) return;
    activateTemplate(template);
    setView("cover");
    renderTemplateList();
  });
}

bindEvents();
renderTemplatePreview();
renderTemplateList();
renderDocumentPages();
renderDocumentResults();
updateGlobalDownloadButton();

window.__xhsAppSelfTest = async function selfTest() {
  const imageCanvas = document.createElement("canvas");
  imageCanvas.width = 1080;
  imageCanvas.height = 1440;
  const imageCtx = imageCanvas.getContext("2d");
  const gradient = imageCtx.createLinearGradient(0, 0, 1080, 1440);
  gradient.addColorStop(0, "#fff7ec");
  gradient.addColorStop(1, "#d7ebe6");
  imageCtx.fillStyle = gradient;
  imageCtx.fillRect(0, 0, 1080, 1440);
  imageCtx.fillStyle = "#111111";
  imageCtx.font = '700 84px "PingFang SC", system-ui, sans-serif';
  imageCtx.textAlign = "center";
  imageCtx.fillText("旧标题示例", 540, 480);
  imageCtx.fillStyle = "#cc3d2b";
  imageCtx.font = '600 46px "PingFang SC", system-ui, sans-serif';
  imageCtx.fillText("旧副标题", 540, 680);

  const image = new Image();
  await new Promise((resolve) => {
    image.onload = resolve;
    image.src = imageCanvas.toDataURL("image/png");
  });

  state.template = {
    id: makeId(),
    name: "自检模板",
    fileName: "self-test.png",
    image,
    referenceUrl: image.src,
    boxes: getTemplateTextBoxes(image.width, image.height),
    generationMode: "direct",
    createdAt: new Date().toISOString(),
  };
  state.templates.unshift(state.template);
  els.generateCovers.disabled = false;
  els.textBoxCount.textContent = String(state.template.boxes.length);
  els.templateStatus.textContent = "可生成";
  setModeBadge("direct");
  renderTemplatePreview();
  generateCovers();

  state.collageImages = Array.from({ length: 4 }, () => ({ image, url: image.src, file: null }));
  els.generateCollages.disabled = false;
  generateCollages();

  state.documentResults = [
    {
      id: makeId(),
      fileName: "document_001.png",
      format: "png",
      dataUrl: imageCanvas.toDataURL("image/png"),
    },
  ];
  renderDocumentResults();
  renderTemplateList();

  return {
    coverResults: state.coverResults.length,
    collageResults: state.collageResults.length,
    documentResults: state.documentResults.length,
    templateMode: state.template.generationMode,
  };
};
