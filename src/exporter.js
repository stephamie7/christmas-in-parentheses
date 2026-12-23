/**
 * High-DPI PNG snapshot & 5-second Live Card WebM video exporter.
 */

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportSnapshotPng(canvas, sceneId = 'tree', themeId = 'pine') {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('无法导出 PNG 图像'));
          return;
        }
        const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
        downloadBlob(blob, `christmas-parentheses-${sceneId}-${themeId}-${stamp}.png`);
        resolve();
      },
      'image/png',
      1.0
    );
  });
}

export async function shareSnapshotMobile(canvas, sceneId = 'tree', themeId = 'pine') {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1.0));
  if (!blob) throw new Error('生成分享图片失败');

  const filename = `christmas-parentheses-${sceneId}-${themeId}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    const shareData = {
      title: '( Christmas, Enclosed ) · 2026',
      text: '我把圣诞节装进了括号里 🎄✨',
      files: [file],
    };
    if (!navigator.canShare || navigator.canShare({ files: [file] })) {
      await navigator.share(shareData);
      return 'shared';
    }
  }

  downloadBlob(blob, filename);
  return 'downloaded';
}

export function recordLiveCard(canvas, durationMs = 5000, onTick = null) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      reject(new Error('当前浏览器不支持 Canvas 实时录屏导出，请使用 PNG 截图或 Chrome/Edge/Safari 最新版'));
      return;
    }

    const stream = canvas.captureStream(30);
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    let recorder;
    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_000_000 }) : new MediaRecorder(stream);
    } catch (err) {
      reject(err);
      return;
    }

    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const type = recorder.mimeType || 'video/webm';
      const ext = type.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type });
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      downloadBlob(blob, `christmas-live-${stamp}.${ext}`);
      resolve({ ext, size: blob.size });
    };

    recorder.onerror = (ev) => {
      reject(ev.error || new Error('录制 Live 卡片失败'));
    };

    recorder.start(120);

    const startTime = performance.now();
    const interval = setInterval(() => {
      const elapsed = performance.now() - startTime;
      const remaining = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
      if (onTick) onTick(remaining);
    }, 200);

    setTimeout(() => {
      clearInterval(interval);
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      stream.getTracks().forEach((t) => t.stop());
    }, durationMs);
  });
}
