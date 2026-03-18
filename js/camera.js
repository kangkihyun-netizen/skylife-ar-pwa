// ─────────────────────────────────────────
//  Camera + QR Scanner
// ─────────────────────────────────────────
const Camera = (() => {
  let stream = null;
  let rafId  = null;
  let onDetect = null;
  let lastDetected = null;
  let cooldown = false;

  function stop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }

  async function startQR(videoEl, canvasEl, detectCallback) {
    stop();
    onDetect = detectCallback;
    lastDetected = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      videoEl.srcObject = stream;
      await videoEl.play();
      const ctx = canvasEl.getContext('2d');
      function scan() {
        if (videoEl.readyState === videoEl.HAVE_ENOUGH_DATA) {
          canvasEl.width  = videoEl.videoWidth;
          canvasEl.height = videoEl.videoHeight;
          ctx.drawImage(videoEl, 0, 0);
          const img = ctx.getImageData(0, 0, canvasEl.width, canvasEl.height);
          if (window.jsQR) {
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (code && code.data && !cooldown) {
              if (code.data !== lastDetected) {
                lastDetected = code.data;
                cooldown = true;
                drawBox(ctx, code.location);
                onDetect(code.data);
                setTimeout(() => { cooldown = false; lastDetected = null; }, 3000);
              }
            }
          }
        }
        rafId = requestAnimationFrame(scan);
      }
      scan();
    } catch (err) {
      console.error('Camera error:', err);
      throw err;
    }
  }

  function drawBox(ctx, loc) {
    ctx.strokeStyle = '#00d4ff';
    ctx.lineWidth   = 4;
    ctx.beginPath();
    ctx.moveTo(loc.topLeftCorner.x,     loc.topLeftCorner.y);
    ctx.lineTo(loc.topRightCorner.x,    loc.topRightCorner.y);
    ctx.lineTo(loc.bottomRightCorner.x, loc.bottomRightCorner.y);
    ctx.lineTo(loc.bottomLeftCorner.x,  loc.bottomLeftCorner.y);
    ctx.closePath();
    ctx.stroke();
  }

  // 단순 사진 촬영 (input[type=file] 방식 – iOS PWA 호환)
  function capturePhoto() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type    = 'file';
      input.accept  = 'image/*';
      input.capture = 'environment';
      input.onchange = e => {
        const file = e.target.files[0];
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = ev => resolve(ev.target.result); // base64
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }

  // 갤러리에서 선택
  function pickFromGallery() {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type   = 'file';
      input.accept = 'image/*';
      input.onchange = e => {
        const file = e.target.files[0];
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = ev => resolve(ev.target.result);
        reader.readAsDataURL(file);
      };
      input.click();
    });
  }

  return { startQR, stop, capturePhoto, pickFromGallery };
})();
