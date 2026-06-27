const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { URL } = require("node:url");

const ROOT = __dirname;
const ENV = { ...loadEnv(path.join(ROOT, ".env")), ...process.env };
const PORT = Number(ENV.PORT || 4173);
const ARK_API_KEY = ENV.ARK_API_KEY || "";
const ARK_IMAGE_MODEL = ENV.ARK_IMAGE_MODEL || "doubao-seedream-5-0-260128";
const ARK_IMAGE_ENDPOINT = ENV.ARK_IMAGE_ENDPOINT || "https://ark.cn-beijing.volces.com/api/v3/images/generations";
const SOFFICE_PATH = ENV.SOFFICE_PATH || "/Applications/LibreOffice.app/Contents/MacOS/soffice";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`XHS generator running at http://127.0.0.1:${PORT}/index.html`);
  });
}

module.exports = handleRequest;

async function handleRequest(req, res) {
  try {
    const requestUrl = new URL(req.url, `http://${req.headers.host}`);
    if (req.method === "POST" && requestUrl.pathname === "/api/seedream-generate") {
      const body = await readJson(req);
      const result = await generateWithSeedream(body);
      return sendJson(res, 200, result);
    }

    if (req.method === "POST" && requestUrl.pathname === "/api/convert-document") {
      const result = await convertDocument(req);
      return sendJson(res, 200, result);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendJson(res, 405, { error: "Method not allowed" });
    }

    return serveStatic(req, res, requestUrl.pathname);
  } catch (error) {
    return sendJson(res, error.status || 500, { error: error.message || "Server error" });
  }
}

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .reduce((env, line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return env;
      const index = trimmed.indexOf("=");
      if (index === -1) return env;
      const key = trimmed.slice(0, index).trim();
      let value = trimmed.slice(index + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      env[key] = value;
      return env;
    }, {});
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(res, status, data) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === "/" ? "/index.html" : decodeURIComponent(pathname);
  const filePath = path.normalize(path.join(ROOT, safePath));
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { "content-type": MIME_TYPES[ext] || "application/octet-stream" });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(filePath).pipe(res);
}

async function generateWithSeedream({ imageUrl, prompt, maxImages = 1, size = "2K", watermark = false }) {
  requireArkApiKey();
  if (!/^https?:\/\//i.test(imageUrl || "")) {
    const error = new Error("Seedream requires a public template image URL in the image field.");
    error.status = 400;
    throw error;
  }

  const count = Math.min(10, Math.max(1, Number(maxImages) || 1));
  const finalPrompt = buildSeedreamPrompt(prompt);
  const payload = {
    model: ARK_IMAGE_MODEL,
    prompt: finalPrompt,
    image: imageUrl,
    sequential_image_generation: count > 1 ? "auto" : "disabled",
    response_format: "url",
    size,
    stream: false,
    watermark: Boolean(watermark),
  };
  if (count > 1) {
    payload.sequential_image_generation_options = { max_images: count };
  }

  const response = await fetch(ARK_IMAGE_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${ARK_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error?.message || data.message || `Seedream request failed with ${response.status}`);
  }

  const images = extractSeedreamImages(data);
  if (!images.length) {
    throw new Error("Seedream returned no image URL. Check the raw response in server logs.");
  }

  return {
    model: ARK_IMAGE_MODEL,
    prompt: finalPrompt,
    images,
    raw: data,
  };
}

async function convertDocument(req) {
  requireSoffice();
  const file = await readMultipartFile(req);
  if (!file) {
    const error = new Error("No document file uploaded.");
    error.status = 400;
    throw error;
  }

  const ext = path.extname(file.filename).toLowerCase() || ".docx";
  if (![".doc", ".docx", ".ppt", ".pptx"].includes(ext)) {
    const error = new Error("Only .doc, .docx, .ppt and .pptx files can be converted.");
    error.status = 400;
    throw error;
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), "xhs-doc-"));
  const inputName = `input${ext}`;
  const inputPath = path.join(workDir, inputName);
  fs.writeFileSync(inputPath, file.data);

  try {
    await runSoffice(["--headless", "--convert-to", "pdf", "--outdir", workDir, inputPath], workDir);
    const pdfPath = path.join(workDir, "input.pdf");
    if (!fs.existsSync(pdfPath)) {
      throw new Error("LibreOffice did not produce a PDF file.");
    }
    const pdf = fs.readFileSync(pdfPath);
    return {
      fileName: `${path.basename(file.filename, ext)}.pdf`,
      pdfDataUrl: `data:application/pdf;base64,${pdf.toString("base64")}`,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

function requireSoffice() {
  if (!fs.existsSync(SOFFICE_PATH)) {
    const error = new Error(`LibreOffice soffice not found at ${SOFFICE_PATH}.`);
    error.status = 501;
    throw error;
  }
}

function runSoffice(args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(SOFFICE_PATH, args, { cwd });
    const stdout = [];
    const stderr = [];
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve(Buffer.concat(stdout).toString("utf8"));
        return;
      }
      const message = Buffer.concat(stderr).toString("utf8") || Buffer.concat(stdout).toString("utf8") || `LibreOffice exited with ${code}`;
      reject(new Error(message.trim()));
    });
  });
}

async function readMultipartFile(req) {
  const contentType = req.headers["content-type"] || "";
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  if (!boundaryMatch) {
    const error = new Error("Expected multipart/form-data upload.");
    error.status = 400;
    throw error;
  }
  const boundary = Buffer.from(`--${boundaryMatch[1] || boundaryMatch[2]}`);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const parts = splitMultipart(body, boundary);

  for (const part of parts) {
    const separator = part.indexOf(Buffer.from("\r\n\r\n"));
    if (separator === -1) continue;
    const header = part.slice(0, separator).toString("utf8");
    const data = part.slice(separator + 4, part.length - 2);
    const disposition = /content-disposition:[^\r\n]+/i.exec(header)?.[0] || "";
    const name = /name="([^"]+)"/i.exec(disposition)?.[1] || "";
    const filename = /filename="([^"]*)"/i.exec(disposition)?.[1] || "";
    if (name === "file" && filename) {
      return {
        filename: path.basename(filename),
        data,
      };
    }
  }
  return null;
}

function splitMultipart(body, boundary) {
  const parts = [];
  let start = body.indexOf(boundary);
  while (start !== -1) {
    start += boundary.length;
    if (body[start] === 45 && body[start + 1] === 45) break;
    if (body[start] === 13 && body[start + 1] === 10) start += 2;
    const next = body.indexOf(boundary, start);
    if (next === -1) break;
    parts.push(body.slice(start, next));
    start = next;
  }
  return parts;
}

function buildSeedreamPrompt(prompt) {
  const targetText = String(prompt || "").trim() || "高一暑假衔接讲义 外研版英语";
  return [
    "请基于参考图生成一张新的小红书封面成品图。",
    "严格保留参考图的背景、构图、版式、装饰、文字位置、字体风格、颜色风格和整体视觉气质。",
    "只替换图片中的原有文字内容，不要新增参考图中没有的元素，不要改变整体设计，不要重绘背景。",
    `将原图中的文字替换为：${targetText}`,
    "如果原图有主标题、副标题、标签等层级，请按原有层级和排版拆分这些新文字。",
    "输出一张完整成品图。",
  ].join("\n");
}

function extractSeedreamImages(data) {
  const images = [];
  const candidates = [
    ...(Array.isArray(data?.data) ? data.data : []),
    ...(Array.isArray(data?.images) ? data.images : []),
    ...(Array.isArray(data?.result?.images) ? data.result.images : []),
  ];

  for (const item of candidates) {
    const url = item?.url || item?.image_url || item?.imageUrl;
    const base64 = item?.b64_json || item?.base64 || item?.image_base64;
    if (url) images.push({ url });
    if (base64) images.push({ dataUrl: base64.startsWith("data:") ? base64 : `data:image/png;base64,${base64}` });
  }

  if (data?.url) images.push({ url: data.url });
  if (data?.image_url) images.push({ url: data.image_url });
  if (data?.imageUrl) images.push({ url: data.imageUrl });
  return images;
}

function requireArkApiKey() {
  if (!ARK_API_KEY) {
    const error = new Error("ARK_API_KEY is missing. Fill it in .env and restart the server.");
    error.status = 501;
    throw error;
  }
}
