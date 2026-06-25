export interface ResolutionInfo {
  width: number;
  height: number;
  tierName: string;
}

/**
 * Detects the standard resolution tier based on the minimum dimension (height in landscape, width in portrait).
 */
export function getResolutionInfo(width: number, height: number): ResolutionInfo {
  const minDim = Math.min(width, height);
  let tierName = "SD";
  
  if (minDim <= 360) tierName = "360p";
  else if (minDim <= 480) tierName = "480p";
  else if (minDim <= 720) tierName = "720p";
  else if (minDim <= 1080) tierName = "1080p";
  else if (minDim <= 1440) tierName = "1440p (2K)";
  else tierName = "2160p (4K)";

  return { width, height, tierName };
}

/**
 * Calculates target upscaled dimensions ensuring quality improvement:
 * - <= 480p -> 720p
 * - 720p -> 1080p
 * - 1080p -> 1440p (2K)
 * - > 1080p -> 2160p (4K)
 * Maintains exact aspect ratio.
 */
export function getEnhancedDimensions(
  width: number,
  height: number
): { width: number; height: number; targetTier: string } {
  const isLandscape = width >= height;
  const currentMinDim = isLandscape ? height : width;

  let targetMinDim = 720;
  let targetTier = "720p";

  if (currentMinDim <= 480) {
    targetMinDim = 720;
    targetTier = "720p";
  } else if (currentMinDim <= 720) {
    targetMinDim = 1080;
    targetTier = "1080p";
  } else if (currentMinDim <= 1080) {
    targetMinDim = 1440;
    targetTier = "1440p (2K)";
  } else {
    targetMinDim = 2160;
    targetTier = "2160p (4K)";
  }

  let targetWidth = 0;
  let targetHeight = 0;

  if (isLandscape) {
    targetHeight = targetMinDim;
    targetWidth = Math.round((width / height) * targetHeight);
  } else {
    targetWidth = targetMinDim;
    targetHeight = Math.round((height / width) * targetWidth);
  }

  return { width: targetWidth, height: targetHeight, targetTier };
}

export interface EnhancementSettings {
  sharpen: number;     // 0 to 1
  contrast: number;    // 1.0 to 1.5 (e.g. 1.0 = normal, 1.2 = +20%)
  saturation: number;  // 1.0 to 1.5 (e.g. 1.0 = normal, 1.15 = +15%)
  brightness: number;  // 0.9 to 1.1 (e.g. 1.0 = normal)
  smoothness: boolean; // toggle bilinear vs bicubic/filter smoothing
}

/**
 * Applies physical upscaling and visual enhancements (sharpening convolution, contrast,
 * saturation, brightness) on a canvas, returning the base64 data URL.
 */
export function enhanceImage(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  settings: EnhancementSettings
): string {
  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    return img.src; // Fallback
  }

  // Draw the image onto the larger canvas using standard high-quality interpolation
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  
  // Draw base image
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  // Apply filters (brightness, contrast, saturation)
  // Let's use canvas-native filter rendering for lightning fast color adjustments
  const bPercent = Math.round(settings.brightness * 100);
  const cPercent = Math.round(settings.contrast * 100);
  const sPercent = Math.round(settings.saturation * 100);
  
  ctx.filter = `brightness(${bPercent}%) contrast(${cPercent}%) saturate(${sPercent}%)`;
  ctx.drawImage(canvas, 0, 0); // Re-render with color filters applied
  ctx.filter = "none"; // Reset filter

  // If sharpen is activated, run pixel-level convolution
  if (settings.sharpen > 0) {
    try {
      const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
      const sharpenedData = applySharpenConvolution(imgData, settings.sharpen);
      ctx.putImageData(sharpenedData, 0, 0);
    } catch (e) {
      console.error("Canvas pixel operations blocked or failed (e.g., CORS)", e);
    }
  }

  return canvas.toDataURL("image/jpeg", 0.95);
}

/**
 * Helper to apply a sub-pixel sharpening convolution kernel on ImageData
 */
function applySharpenConvolution(imageData: ImageData, strength: number): ImageData {
  const w = imageData.width;
  const h = imageData.height;
  const src = imageData.data;
  const dst = new Uint8ClampedArray(src.length);

  // Copy alpha and fill base array
  dst.set(src);

  // Sharpen Kernel params:
  //      0,     -s,      0
  //     -s,   1 + 4s,   -s
  //      0,     -s,      0
  const s = strength * 0.35; // Calibrate so that 1.0 strength is crisp but not overly grainy
  const centerWeight = 1 + 4 * s;

  for (let y = 1; y < h - 1; y++) {
    const rowOffset = y * w * 4;
    const prevRowOffset = (y - 1) * w * 4;
    const nextRowOffset = (y + 1) * w * 4;

    for (let x = 1; x < w - 1; x++) {
      const idx = rowOffset + x * 4;
      
      const leftIdx = idx - 4;
      const rightIdx = idx + 4;
      const topIdx = prevRowOffset + x * 4;
      const bottomIdx = nextRowOffset + x * 4;

      // RGB channels
      for (let channel = 0; channel < 3; channel++) {
        const currentVal = src[idx + channel];
        const neighborSum = 
          src[leftIdx + channel] +
          src[rightIdx + channel] +
          src[topIdx + channel] +
          src[bottomIdx + channel];

        const sharpenedVal = centerWeight * currentVal - s * neighborSum;
        dst[idx + channel] = Math.min(255, Math.max(0, sharpenedVal));
      }
      
      // Keep alpha original
      dst[idx + 3] = src[idx + 3];
    }
  }

  return new ImageData(dst, w, h);
}
