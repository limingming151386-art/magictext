import type { ImageAsset } from '../types/editor';

export interface BuiltinSampleDescriptor {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  gradientClass: string;
}

export const BUILTIN_SAMPLES: BuiltinSampleDescriptor[] = [
  {
    id: 'poster',
    title: '渐变营销海报',
    subtitle: '中英混排 · 渐变背景测试',
    badge: '推荐测试',
    gradientClass: 'from-blue-600 via-indigo-600 to-purple-700',
  },
  {
    id: 'price_card',
    title: '电商价格标签',
    subtitle: '纯色卡片 · 数字/价格修改',
    badge: '高频场景',
    gradientClass: 'from-amber-500 via-orange-500 to-rose-500',
  },
  {
    id: 'textured_sign',
    title: '复古质感标牌',
    subtitle: '纹理底色 · 倾斜排版测试',
    badge: '纹理修复',
    gradientClass: 'from-emerald-700 via-teal-700 to-slate-800',
  },
];

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function generateBuiltinSample(sampleId: string): ImageAsset {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  if (sampleId === 'price_card') {
    canvas.width = 1200;
    canvas.height = 800;

    // Clean warm studio backdrop
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 1200, 800);

    // Top banner strip
    const topGrad = ctx.createLinearGradient(0, 0, 1200, 0);
    topGrad.addColorStop(0, '#0f172a');
    topGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, 1200, 136);

    ctx.fillStyle = '#f8fafc';
    ctx.font = "bold 48px 'Microsoft YaHei', 'PingFang SC', Arial, sans-serif";
    ctx.fillText('MAGIC STORE 限时特惠', 68, 86);

    ctx.fillStyle = '#fbbf24';
    ctx.font = "bold 34px 'Arial', sans-serif";
    ctx.fillText('FLASH SALE', 910, 82);

    // Main white product card
    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 12;
    drawRoundedRect(ctx, 72, 185, 1056, 540, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Left product visual placeholder
    const prodGrad = ctx.createLinearGradient(112, 225, 492, 685);
    prodGrad.addColorStop(0, '#e0f2fe');
    prodGrad.addColorStop(1, '#c7d2fe');
    drawRoundedRect(ctx, 112, 225, 380, 460, 22);
    ctx.fillStyle = prodGrad;
    ctx.fill();

    // Minimalist headphones illustration inside product visual
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(302, 445, 106, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#1d4ed8';
    drawRoundedRect(ctx, 178, 435, 44, 110, 20);
    ctx.fill();
    drawRoundedRect(ctx, 382, 435, 44, 110, 20);
    ctx.fill();

    // Right info texts
    drawRoundedRect(ctx, 548, 240, 210, 52, 26);
    ctx.fillStyle = '#fee2e2';
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.font = "bold 28px 'Microsoft YaHei', Arial, sans-serif";
    ctx.fillText('热销新品 TOP 1', 572, 276);

    ctx.fillStyle = '#0f172a';
    ctx.font = "bold 54px 'Microsoft YaHei', Arial, sans-serif";
    ctx.fillText('AirSound Pro 降噪耳机', 548, 368);

    ctx.fillStyle = '#475569';
    ctx.font = "normal 32px 'Microsoft YaHei', Arial, sans-serif";
    ctx.fillText('48小时超长续航 · 空间音频', 548, 434);

    // Price highlight box
    drawRoundedRect(ctx, 548, 480, 520, 112, 18);
    ctx.fillStyle = '#fff7ed';
    ctx.fill();

    ctx.fillStyle = '#ea580c';
    ctx.font = "bold 66px 'Arial', 'Microsoft YaHei', sans-serif";
    ctx.fillText('¥ 599', 580, 558);

    ctx.fillStyle = '#94a3b8';
    ctx.font = "normal 34px 'Arial', sans-serif";
    ctx.fillText('¥ 899', 806, 552);

    ctx.fillStyle = '#334155';
    ctx.font = "normal 28px 'Microsoft YaHei', Arial, sans-serif";
    ctx.fillText('活动截止日期: 2026-12-31', 548, 656);

    return {
      id: `sample-price-${Date.now()}`,
      name: '示例-电商价格标签.png',
      src: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
      mimeType: 'image/png',
    };
  }

  if (sampleId === 'textured_sign') {
    canvas.width = 1200;
    canvas.height = 800;

    // Warm textured parchment / signboard background
    const bgGrad = ctx.createRadialGradient(580, 380, 80, 600, 400, 760);
    bgGrad.addColorStop(0, '#f5ecd9');
    bgGrad.addColorStop(0.65, '#e8d7b7');
    bgGrad.addColorStop(1, '#d3bc94');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 800);

    // Procedural subtle paper grain texture
    const imgData = ctx.getImageData(0, 0, 1200, 800);
    const d = imgData.data;
    let seed = 4219;
    for (let i = 0; i < d.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) & 0xffffffff;
      const noise = (((seed >>> 24) / 255) - 0.5) * 18;
      d[i] = Math.max(0, Math.min(255, d[i] + noise));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + noise));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + noise));
    }
    ctx.putImageData(imgData, 0, 0);

    // Decorative border frame
    ctx.strokeStyle = '#785a3a';
    ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, 1104, 704);
    ctx.strokeStyle = 'rgba(120, 90, 58, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 64, 1072, 672);

    ctx.fillStyle = '#3e2723';
    ctx.font = "bold 74px 'Georgia', 'Songti SC', serif";
    ctx.fillText('COFFEE ROASTERS', 210, 250);

    ctx.fillStyle = '#5d4037';
    ctx.font = "bold 50px 'Microsoft YaHei', serif";
    ctx.fillText('手工精品咖啡烘焙工坊', 325, 360);

    ctx.fillStyle = '#6d4c41';
    ctx.font = "normal 36px 'Arial', 'Microsoft YaHei', sans-serif";
    ctx.fillText('OPEN DAILY  08:30 - 21:00', 360, 485);

    ctx.fillStyle = '#8d6e63';
    ctx.font = "bold 32px 'Microsoft YaHei', Arial, sans-serif";
    ctx.fillText('今日特调: 冰滴耶加雪菲  ¥38', 358, 598);

    return {
      id: `sample-sign-${Date.now()}`,
      name: '示例-复古质感标牌.png',
      src: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
      mimeType: 'image/png',
    };
  }

  // Default: 'poster' — clean bilingual gradient banner
  canvas.width = 1200;
  canvas.height = 800;

  const grad = ctx.createLinearGradient(0, 0, 1200, 800);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(0.52, '#312e81');
  grad.addColorStop(1, '#581c87');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 800);

  // Subtle ambient glow circles (far from text)
  const glow1 = ctx.createRadialGradient(1040, 130, 10, 1040, 130, 260);
  glow1.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
  glow1.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(740, 0, 460, 420);

  // Badge pill
  drawRoundedRect(ctx, 100, 118, 330, 56, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();

  ctx.fillStyle = '#93c5fd';
  ctx.font = "bold 28px 'Arial', 'Microsoft YaHei', sans-serif";
  ctx.fillText('MAGICTEXT STUDIO', 130, 156);

  // Main headline
  ctx.fillStyle = '#ffffff';
  ctx.font = "bold 76px 'Microsoft YaHei', 'PingFang SC', Arial, sans-serif";
  ctx.fillText('AI 智能图片改字工具', 100, 300);

  // Subtitle
  ctx.fillStyle = '#e2e8f0';
  ctx.font = "normal 42px 'Arial', 'Microsoft YaHei', sans-serif";
  ctx.fillText('Edit Any Text on Images Effortlessly', 100, 385);

  // Light info card at bottom
  drawRoundedRect(ctx, 100, 465, 1000, 225, 26);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = "bold 46px 'Microsoft YaHei', Arial, sans-serif";
  ctx.fillText('点击任意文字即可一键擦除并替换', 148, 558);

  ctx.fillStyle = '#2563eb';
  ctx.font = "bold 36px 'Arial', 'Microsoft YaHei', sans-serif";
  ctx.fillText('VERSION 2.0  |  WINDOWS & ANDROID PWA', 148, 636);

  return {
    id: `sample-poster-${Date.now()}`,
    name: '示例-渐变营销海报.png',
    src: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
    mimeType: 'image/png',
  };
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = src;
  });
}

export async function fileToImageAsset(file: File): Promise<ImageAsset> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });

  const img = await loadHtmlImage(dataUrl);
  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name || 'image.png',
    src: dataUrl,
    width: img.naturalWidth,
    height: img.naturalHeight,
    mimeType: file.type || 'image/png',
  };
}

export function imageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return canvas;
}
