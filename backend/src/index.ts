import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import sharp from 'sharp';

dotenv.config();

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 },
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const port = Number(process.env.PORT || 8787);
const cutoutKey = process.env.CUTOUT_API_KEY || '';
const cutoutProvider = process.env.CUTOUT_PROVIDER || '';

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/cutout/status', (_req, res) => {
  res.json({
    enabled: Boolean(cutoutKey && cutoutProvider),
    provider: cutoutKey ? cutoutProvider : null,
  });
});

app.post('/api/image/compress', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: '没有上传文件' });
      return;
    }
    const output = await sharp(req.file.buffer)
      .rotate()
      .resize(4096, 4096, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    res.type('image/webp').send(output);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '图片处理失败' });
  }
});

app.post('/api/cutout', upload.single('file'), async (req, res) => {
  if (!cutoutKey || !cutoutProvider) {
    res.status(501).json({ error: '未配置 AI 抠图服务，请使用手动抠图。密钥只能放在服务端环境变量中。' });
    return;
  }
  if (!req.file) {
    res.status(400).json({ error: '没有上传文件' });
    return;
  }

  try {
    if (cutoutProvider === 'removebg') {
      const body = new FormData();
      body.append('image_file', new Blob([req.file.buffer]), req.file.originalname || 'image.png');
      body.append('size', 'auto');
      const response = await fetch('https://api.remove.bg/v1.0/removebg', {
        method: 'POST',
        headers: { 'X-Api-Key': cutoutKey },
        body,
      });
      if (!response.ok) {
        const text = await response.text();
        res.status(502).json({ error: `自动抠图失败：${text.slice(0, 180)}` });
        return;
      }
      const buf = Buffer.from(await response.arrayBuffer());
      res.type('image/png').send(buf);
      return;
    }

    res.status(501).json({ error: `不支持的抠图服务：${cutoutProvider}` });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : '自动抠图失败' });
  }
});

app.listen(port, () => {
  console.log(`image studio api http://127.0.0.1:${port}`);
});
