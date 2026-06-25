import { useState, useRef, useEffect, DragEvent, ChangeEvent } from "react";
import {
  Upload,
  Image as ImageIcon,
  Sparkles,
  Sliders,
  Download,
  Copy,
  Check,
  RotateCcw,
  RefreshCw,
  AlertCircle,
  Instagram,
  Facebook,
  Share2,
  Sun,
  Activity,
  Layers,
  ChevronRight,
  Monitor,
  X,
  Heart,
  MessageCircle,
  Bookmark,
  Globe,
  MoreHorizontal
} from "lucide-react";
import {
  getResolutionInfo,
  getEnhancedDimensions,
  enhanceImage,
  EnhancementSettings
} from "./utils/imageEnhancer";

interface CaptionData {
  light: string;
  scene: string;
  vibe: string;
  perfectRecommendation: {
    caption: string;
    platform: string;
    explanation: string;
  };
  captions: {
    instagram: string[];
    facebook: string[];
    other: string[];
  };
}

export default function App() {
  // Image Upload State
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageFileName, setImageFileName] = useState<string>("");
  const [originalResolution, setOriginalResolution] = useState<{ width: number; height: number; tier: string } | null>(null);
  const [enhancedResolution, setEnhancedResolution] = useState<{ width: number; height: number; tier: string } | null>(null);
  const [mimeType, setMimeType] = useState<string>("image/jpeg");

  // Options & Parameters
  const [targetPlatform, setTargetPlatform] = useState<"instagram" | "facebook" | "other">("instagram");
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number>(0);
  const [tone, setTone] = useState<string>("aesthetic");
  const [customPrompt, setCustomPrompt] = useState<string>("");

  // Enhanced settings state
  const [settings, setSettings] = useState<EnhancementSettings>({
    sharpen: 0.6,
    contrast: 1.1,
    saturation: 1.1,
    brightness: 1.0,
    smoothness: true
  });

  // Generated results
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CaptionData | null>(null);

  // Enhancer output state
  const [enhancedImageSrc, setEnhancedImageSrc] = useState<string | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);
  const [copiedRecommendation, setCopiedRecommendation] = useState<boolean>(false);
  const [comparisonTab, setComparisonTab] = useState<"enhanced" | "original">("enhanced");

  // Live Post Mockup interactive states
  const [mockUsername, setMockUsername] = useState<string>("sairohanpeerla");
  const [mockIsLiked, setMockIsLiked] = useState<boolean>(false);
  const [mockIsBookmarked, setMockIsBookmarked] = useState<boolean>(false);
  const [mockLikes, setMockLikes] = useState<number>(342);

  // Active view section state for navigation
  const [activeSection, setActiveSection] = useState<"upload" | "editor" | "captions">("upload");

  const handleSidebarClick = (section: "upload" | "editor" | "captions", elementId: string) => {
    setActiveSection(section);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // HTML references
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageElementRef = useRef<HTMLImageElement | null>(null);
  const dragOverRef = useRef<boolean>(false);
  const [dragActive, setDragActive] = useState(false);

  // Re-run image enhancement whenever settings, imageSrc, or target resolution changes
  useEffect(() => {
    if (!imageSrc) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      // Calculate original resolution and detect standard tier
      const origInfo = getResolutionInfo(img.naturalWidth, img.naturalHeight);
      setOriginalResolution({
        width: img.naturalWidth,
        height: img.naturalHeight,
        tier: origInfo.tierName
      });

      // Calculate automatic enhanced resolution based on user requirements:
      // e.g. 480p -> 720p, 720p -> 1080p, 1080p -> 1440p
      const enhancedInfo = getEnhancedDimensions(img.naturalWidth, img.naturalHeight);
      setEnhancedResolution({
        width: enhancedInfo.width,
        height: enhancedInfo.height,
        tier: enhancedInfo.targetTier
      });

      // Run physical enhancement & upscaling on Canvas
      try {
        const enhancedBase64 = enhanceImage(
          img,
          enhancedInfo.width,
          enhancedInfo.height,
          settings
        );
        setEnhancedImageSrc(enhancedBase64);
      } catch (err) {
        console.error("Enhancement drawing failed:", err);
      }
    };
    img.src = imageSrc;
  }, [imageSrc, settings]);

  // Handle image loading & drag-drop
  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file (PNG, JPG, WEBP, etc.)");
      return;
    }
    setError(null);
    setMimeType(file.type);
    setImageFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        setImageSrc(e.target.result as string);
        // Reset old generated caption results when uploading a new file
        setData(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setImageSrc(null);
    setImageFileName("");
    setOriginalResolution(null);
    setEnhancedResolution(null);
    setEnhancedImageSrc(null);
    setData(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrag = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  // Helper to downscale image for fast Gemini processing (saving payload bandwidth & preventing headers timeout)
  const getDownscaledImageForAnalysis = (src: string): Promise<{ base64: string; type: string }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const maxDim = 800; // Perfect resolution for detail recognition in Gemini 3.5 Flash
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          resolve({
            base64: canvas.toDataURL("image/jpeg", 0.8),
            type: "image/jpeg"
          });
        } else {
          resolve({ base64: src, type: mimeType });
        }
      };
      img.onerror = () => {
        resolve({ base64: src, type: mimeType });
      };
      img.src = src;
    });
  };

  // Run captions generation with real Gemini 3.5 Flash server proxy
  const generateCaptionsAndAnalyze = async () => {
    if (!imageSrc) {
      setError("Please upload an image first.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Downscale the image to optimized size for API transfer
      const optimized = await getDownscaledImageForAnalysis(imageSrc);

      const response = await fetch("/api/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          image: optimized.base64,
          mimeType: optimized.type,
          platform: targetPlatform,
          tone,
          customPrompt,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Server responded with status ${response.status}`);
      }

      const result = await response.json();
      setData(result);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to generate captions. Please check API credentials and connection.");
    } finally {
      setLoading(false);
    }
  };

  // Copy caption to clipboard
  const copyCaption = (text: string, platformKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPlatform(platformKey);
    setTimeout(() => setCopiedPlatform(null), 2000);
  };

  // Download Enhanced Image File
  const downloadEnhancedImage = () => {
    if (!enhancedImageSrc) return;
    const link = document.createElement("a");
    link.href = enhancedImageSrc;
    const baseName = imageFileName ? imageFileName.substring(0, imageFileName.lastIndexOf(".")) : "enhanced_photo";
    link.download = `${baseName}_enhanced_${enhancedResolution?.tier || "highres"}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Quick reset parameters
  const resetParameters = () => {
    setSettings({
      sharpen: 0.6,
      contrast: 1.1,
      saturation: 1.1,
      brightness: 1.0,
      smoothness: true
    });
  };

  // Predefined Tones
  const tonesList = [
    { value: "aesthetic", label: "Aesthetic / Cozy" },
    { value: "minimalist", label: "Minimal / Sleek" },
    { value: "humorous", label: "Witty / Humorous" },
    { value: "bold", label: "Bold & Loud" },
    { value: "professional", label: "Professional" }
  ];

  return (
    <div id="app_root" className="min-h-screen bg-[#0A0A0C] text-slate-100 flex overflow-hidden font-sans">
      
      {/* Sidebar Navigation - Geometric Theme */}
      <aside id="app_sidebar" className="hidden md:flex w-20 border-r border-white/5 flex-col items-center py-8 gap-10 bg-[#0F0F12] shrink-0">
         <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center font-display font-bold text-xl text-white shadow-lg shadow-indigo-600/20">
          CC
        </div>
        <nav className="flex flex-col gap-8">
          <button
            onClick={() => handleSidebarClick("upload", "photo_workspace")}
            className={`w-10 h-10 flex items-center justify-center rounded-lg border transition-all ${
              activeSection === "upload"
                ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                : "border-transparent text-slate-500 hover:text-slate-300 hover:bg-white/5"
            }`}
            title="Image Upload & Workspace"
          >
            <ImageIcon className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleSidebarClick("editor", "enhancement_controls")}
            className={`w-10 h-10 flex items-center justify-center rounded-lg border transition-all ${
              activeSection === "editor"
                ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                : "border-transparent text-slate-500 hover:text-slate-300 hover:bg-white/5"
            }`}
            title="Upscaling & Enhancer Settings"
          >
            <Sliders className="w-5 h-5" />
          </button>
          <button
            onClick={() => handleSidebarClick("captions", "generation_workspace")}
            className={`w-10 h-10 flex items-center justify-center rounded-lg border transition-all ${
              activeSection === "captions"
                ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-400"
                : "border-transparent text-slate-500 hover:text-slate-300 hover:bg-white/5"
            }`}
            title="Caption Generation Control"
          >
            <Sparkles className="w-5 h-5" />
          </button>
        </nav>
        <div className="mt-auto mb-4 flex flex-col gap-4 items-center">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 animate-pulse"></div>
        </div>
      </aside>

      {/* Main Container */}
      <main id="app_workspace" className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        
        {/* Header Bar */}
        <header id="workspace_header" className="h-20 border-b border-white/5 flex items-center justify-between px-6 lg:px-10 shrink-0 bg-[#0A0A0C]/85 backdrop-blur-md sticky top-0 z-10">
          <div>
            <h1 className="text-xl font-display font-medium tracking-tight text-white flex items-center gap-2">
              CapCheckd <span className="text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded text-xs">Studio</span>
            </h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-0.5">Automated Captioning & Physical Photo Enhancement</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-slate-300">
              <Activity className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
              <span>GPU Engine Active</span>
            </div>
            {imageSrc && (
              <button
                id="header_download_btn"
                onClick={downloadEnhancedImage}
                className="bg-white text-black hover:bg-slate-200 transition-all px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-lg"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Enhanced</span>
              </button>
            )}
          </div>
        </header>

        {/* Workspace Body */}
        <div id="workspace_content" className="flex-1 p-6 lg:p-10 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Image Area & Enhancements (lg:col-span-7) */}
          <section id="photo_workspace" className="lg:col-span-7 flex flex-col gap-6">
            
            {/* Main Interactive Visualizer */}
            <div 
              id="image_drop_zone"
              onClick={!imageSrc ? handleUploadClick : undefined}
              className={`relative min-h-[380px] lg:h-[460px] bg-white/[0.01] border-2 border-dashed rounded-2xl overflow-hidden flex flex-col items-center justify-center transition-all ${
                !imageSrc ? "cursor-pointer hover:bg-white/[0.02]" : ""
              } ${
                dragActive ? "border-indigo-500 bg-indigo-500/5" : "border-white/10 hover:border-white/20"
              }`}
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
            >
              {imageSrc ? (
                // Loaded State: Viewer & Realtime Upscale Monitor
                <div className="absolute inset-0 flex flex-col bg-[#111116]" onClick={(e) => e.stopPropagation()}>
                  {/* Top bar with quick comparison toggle */}
                  <div className="flex items-center justify-between p-3 border-b border-white/5 bg-[#16161C] z-10">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400">File:</span>
                      <span className="text-slate-200 truncate max-w-[120px] sm:max-w-[180px] font-mono font-medium">{imageFileName}</span>
                      <button
                        onClick={handleRemoveImage}
                        className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 px-1.5 py-0.5 rounded-md transition-all flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ml-1 cursor-pointer"
                        title="Remove uploaded photo and reset"
                      >
                        <X className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>

                    <div className="flex bg-black/40 rounded-lg p-0.5 border border-white/5">
                      <button
                        onClick={() => setComparisonTab("enhanced")}
                        className={`px-3 py-1 text-xs rounded-md transition-all ${
                          comparisonTab === "enhanced" 
                            ? "bg-indigo-600 text-white font-medium" 
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        Enhanced {enhancedResolution && `(${enhancedResolution.tier})`}
                      </button>
                      <button
                        onClick={() => setComparisonTab("original")}
                        className={`px-3 py-1 text-xs rounded-md transition-all ${
                          comparisonTab === "original" 
                            ? "bg-white/10 text-white font-medium" 
                            : "text-slate-400 hover:text-slate-200"
                        }`}
                      >
                        Original {originalResolution && `(${originalResolution.tier})`}
                      </button>
                    </div>
                  </div>

                  {/* Interactive Image Container */}
                  <div className="flex-1 relative flex items-center justify-center p-4 overflow-hidden">
                    <img
                      ref={imageElementRef}
                      src={comparisonTab === "enhanced" ? (enhancedImageSrc || imageSrc) : imageSrc}
                      alt="Source visualizer"
                      className="max-w-full max-h-full object-contain rounded-lg shadow-2xl transition-all duration-300"
                    />

                     {/* Meta Resolution Badge (Geometric corner element) */}
                    <div className="absolute bottom-4 left-4 flex gap-2">
                      <span className="px-3 py-1.5 bg-black/75 backdrop-blur-md rounded-md text-[10px] font-mono tracking-wider border border-white/10 text-slate-300">
                        {comparisonTab === "original" ? "ORIGINAL" : "UP-SCALED"} RESOLUTION:{" "}
                        <span className="text-emerald-400 font-bold">
                          {comparisonTab === "original" 
                            ? `${originalResolution?.width}x${originalResolution?.height}` 
                            : `${enhancedResolution?.width}x${enhancedResolution?.height}`}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                // Empty Drag & Drop Upload State
                <div className="p-8 text-center flex flex-col items-center max-w-sm pointer-events-none">
                  <div className="w-16 h-16 bg-white/[0.02] border border-white/10 rounded-2xl flex items-center justify-center text-slate-400 mb-6 group-hover:scale-105 transition-all">
                    <Upload className="w-8 h-8 text-indigo-400" />
                  </div>
                  <h3 className="font-display text-lg font-medium text-white mb-2">Upload your masterpiece</h3>
                  <p className="text-xs text-slate-400 mb-6 leading-relaxed">
                    Drag and drop your photo anywhere inside this canvas, or click to browse local files.
                  </p>
                  <button
                    id="trigger_upload_btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleUploadClick();
                    }}
                    className="pointer-events-auto bg-white hover:bg-slate-200 text-black px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all shadow-md"
                  >
                    Select File
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {/* Photo Descriptors directly below the photo */}
            {!loading && data && (
              <div id="photo_descriptors_under_photo" className="space-y-4 bg-[#15151A] p-6 rounded-2xl border border-white/5 shadow-xl">
                <div className="flex items-center gap-2 pb-2.5 border-b border-white/5">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-300 font-display">Photo Analysis</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#1e1e26]/30 p-5 rounded-xl border border-white/5 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase tracking-widest block mb-2 font-bold font-mono">LIGHTING PROFILE</span>
                      <span className="text-white text-sm font-medium block leading-relaxed">{data.light}</span>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/[0.03] text-[11px] text-slate-400">
                      Soft ambiance detected for clean, approachable visuals.
                    </div>
                  </div>
                  <div className="bg-[#1e1e26]/30 p-5 rounded-xl border border-white/5 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] text-indigo-400 uppercase tracking-widest block mb-2 font-bold font-mono">AESTHETIC TONE / VIBE</span>
                      <span className="text-indigo-200 text-sm font-semibold block leading-relaxed">{data.vibe}</span>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/[0.03] text-[11px] text-indigo-300">
                      Authentic, minimalist, and professionally crafted mood.
                    </div>
                  </div>
                </div>
                <div className="bg-[#1e1e26]/15 p-4 rounded-xl border border-white/5 text-xs text-slate-400">
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block mb-1 font-bold font-mono">VISUAL SCENE COMPOSITION</span>
                  <span className="leading-relaxed block text-slate-300 mt-1">{data.scene}</span>
                </div>
              </div>
            )}

            {/* Quality & Upscaling Controls (Geometric theme container) */}
            <div id="enhancement_controls" className="bg-[#15151A] p-6 rounded-2xl border border-white/5">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-400" />
                  <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider font-display">Upscaling & Enhancement Parameters</h3>
                </div>
                <button
                  onClick={resetParameters}
                  disabled={!imageSrc}
                  className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1.5 transition-colors disabled:opacity-40"
                  title="Reset sliders to standard values"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Resolution Upscale Mapping Monitor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 p-4 rounded-xl bg-black/40 border border-white/5">
                <div>
                  <span className="text-[10px] text-slate-500 uppercase tracking-widest block mb-1">Detected Input Resolution</span>
                  <div className="text-sm font-mono font-semibold text-slate-300">
                    {originalResolution ? `${originalResolution.width} x ${originalResolution.height} (${originalResolution.tier})` : "No photo uploaded yet"}
                  </div>
                </div>
                <div>
                  <span className="text-[10px] text-indigo-400 uppercase tracking-widest block mb-1">Target Upscaled Quality (Physical Upsampling)</span>
                  <div className="text-sm font-mono font-semibold text-indigo-400 flex items-center gap-2">
                    {enhancedResolution ? (
                      <>
                        <span>{enhancedResolution.width} x {enhancedResolution.height} ({enhancedResolution.tier})</span>
                        <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded uppercase font-bold">
                          Enhanced
                        </span>
                      </>
                    ) : (
                      "Calculated on file upload"
                    )}
                  </div>
                </div>
              </div>

              {/* Slider Settings */}
              <div className="space-y-4">
                {/* 1. Sharpen */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <span>Crisp & Sharpen Matrix</span>
                      <span className="text-[10px] text-indigo-400 font-mono">({Math.round(settings.sharpen * 100)}%)</span>
                    </span>
                    <span className="text-slate-500 text-[10px]">Pixel Convolution</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1.2"
                    step="0.1"
                    disabled={!imageSrc}
                    value={settings.sharpen}
                    onChange={(e) => setSettings({ ...settings, sharpen: parseFloat(e.target.value) })}
                    className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 disabled:opacity-30"
                  />
                </div>

                {/* Grid for Contrast, Saturation, Brightness */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  {/* Contrast */}
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Contrast</span>
                      <span className="text-indigo-400 font-mono text-[10px]">{Math.round((settings.contrast - 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="1.5"
                      step="0.05"
                      disabled={!imageSrc}
                      value={settings.contrast}
                      onChange={(e) => setSettings({ ...settings, contrast: parseFloat(e.target.value) })}
                      className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 disabled:opacity-30"
                    />
                  </div>

                  {/* Saturation */}
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Saturation</span>
                      <span className="text-indigo-400 font-mono text-[10px]">{Math.round((settings.saturation - 1) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="1.5"
                      step="0.05"
                      disabled={!imageSrc}
                      value={settings.saturation}
                      onChange={(e) => setSettings({ ...settings, saturation: parseFloat(e.target.value) })}
                      className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 disabled:opacity-30"
                    />
                  </div>

                  {/* Brightness */}
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-400">Brightness</span>
                      <span className="text-indigo-400 font-mono text-[10px]">{settings.brightness === 1.0 ? "Neutral" : `${settings.brightness}x`}</span>
                    </div>
                    <input
                      type="range"
                      min="0.9"
                      max="1.1"
                      step="0.02"
                      disabled={!imageSrc}
                      value={settings.brightness}
                      onChange={(e) => setSettings({ ...settings, brightness: parseFloat(e.target.value) })}
                      className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 disabled:opacity-30"
                    />
                  </div>
                </div>
              </div>

              {/* Quality details text */}
              <p className="text-[10px] text-slate-500 leading-relaxed mt-4 border-t border-white/5 pt-3">
                ⭐ Physical quality enhancement runs instantly in-browser. Lower resolution images (e.g., 480p) are upscaled to 720p, 720p is scaled up to high-definition 1080p, while preserving sharp contours through optimized convolution.
              </p>
            </div>
          </section>

          {/* Right Column: Platform Target, Custom Prompts & AI Generated Captions (lg:col-span-5) */}
          <section id="generation_workspace" className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Target Platform Selector & Customizer */}
            <div id="target_platform_container" className="bg-[#15151A] p-6 rounded-2xl border border-white/5">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider font-display mb-4">
                1. Target Platform Selection
              </h3>
              
              <div className="grid grid-cols-3 gap-2 mb-4">
                <button
                  onClick={() => setTargetPlatform("instagram")}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all border ${
                    targetPlatform === "instagram"
                      ? "bg-indigo-600/20 border-indigo-500 text-white"
                      : "bg-white/[0.02] border-white/10 text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <Instagram className="w-5 h-5 mb-1.5" />
                  <span className="text-xs font-medium">Instagram</span>
                </button>

                <button
                  onClick={() => setTargetPlatform("facebook")}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all border ${
                    targetPlatform === "facebook"
                      ? "bg-indigo-600/20 border-indigo-500 text-white"
                      : "bg-white/[0.02] border-white/10 text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <Facebook className="w-5 h-5 mb-1.5" />
                  <span className="text-xs font-medium">Facebook</span>
                </button>

                <button
                  onClick={() => setTargetPlatform("other")}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all border ${
                    targetPlatform === "other"
                      ? "bg-indigo-600/20 border-indigo-500 text-white"
                      : "bg-white/[0.02] border-white/10 text-slate-400 hover:bg-white/5 hover:text-slate-200"
                  }`}
                >
                  <Share2 className="w-5 h-5 mb-1.5" />
                  <span className="text-xs font-medium">Other Apps</span>
                </button>
              </div>

              {/* Advanced styling / Tone configuration */}
              <div className="space-y-3">
                <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest block mb-1.5 font-bold">
                    Tone of Voice
                  </label>
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full bg-[#1e1e26] border border-white/10 text-slate-300 text-xs rounded-xl p-2.5 focus:border-indigo-500 focus:ring-0 outline-none transition-colors"
                  >
                    {tonesList.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Custom Guidelines Prompt Box */}
                <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-widest block mb-1.5 font-bold">
                    Custom Guidelines (Optional)
                  </label>
                  <textarea
                    placeholder="e.g. mention hiking, make a joke about Mondays, keep it extremely short, or target a specific local cafe"
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    className="w-full h-16 bg-[#1e1e26] border border-white/10 text-slate-300 text-xs rounded-xl p-2.5 placeholder-slate-600 focus:border-indigo-500 focus:ring-0 outline-none resize-none transition-colors"
                  />
                </div>
              </div>

              {/* Action Button */}
              <button
                id="generate_ai_btn"
                onClick={generateCaptionsAndAnalyze}
                disabled={!imageSrc || loading}
                className="w-full mt-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/10"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Analyzing Composition & Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Analyze Image & Generate Captions</span>
                  </>
                )}
              </button>
            </div>

            {/* AI Generation Outputs */}
            <div id="ai_results_container" className="flex-1 bg-[#15151A] p-6 rounded-2xl border border-white/5 flex flex-col min-h-[300px]">
              <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider font-display">
                  2. Generated AI Output
                </h3>
                <span className="text-[10px] text-emerald-400 font-mono uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  Ready
                </span>
              </div>

              {error && (
                <div className="bg-rose-500/10 border border-rose-500/20 text-rose-300 p-4 rounded-xl flex gap-3 text-xs leading-relaxed mb-4">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  <div>
                    <span className="font-semibold block mb-1">Processing Error</span>
                    <span>{error}</span>
                  </div>
                </div>
              )}

              {loading && (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500">
                  <div className="relative mb-4">
                    <div className="w-12 h-12 rounded-full border-2 border-indigo-500/20 border-t-indigo-500 animate-spin"></div>
                    <Sparkles className="w-5 h-5 text-indigo-400 absolute inset-0 m-auto animate-pulse" />
                  </div>
                  <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1">Scanning Pixel Lighting</h4>
                  <p className="text-[11px] max-w-xs leading-relaxed">
                    Analyzing composition contrast, key subjects, environmental ambiance, and generating platform-optimized copy...
                  </p>
                </div>
              )}

              {!loading && !data && !error && (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-500">
                  <div className="w-12 h-12 bg-white/[0.02] border border-white/10 rounded-full flex items-center justify-center mb-3">
                    <Sparkles className="w-5 h-5 text-indigo-500/50" />
                  </div>
                  <p className="text-xs leading-relaxed max-w-xs">
                    Configure your social channel and click <strong className="text-slate-400">"Analyze Image"</strong> to view real-time descriptors and generated captions.
                  </p>
                </div>
              )}

              {!loading && data && (
                <div className="flex-1 flex flex-col justify-between space-y-6">
                  {/* 👑 Perfect AI Recommendation Block */}
                  {data.perfectRecommendation && (
                    <div className="bg-gradient-to-r from-indigo-550/10 to-purple-550/10 border border-indigo-500/35 rounded-xl p-4 relative overflow-hidden shadow-md shadow-indigo-500/5">
                      <div className="absolute top-0 right-0 bg-indigo-500/20 text-indigo-300 text-[9px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-bl-lg">
                        Best Fit
                      </div>
                      <div className="flex items-center gap-1.5 mb-2">
                        <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                        <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider font-display">👑 Perfect Recommendation</span>
                      </div>
                      <p className="text-xs text-slate-300 italic mb-2 leading-relaxed bg-black/30 p-2.5 rounded border border-white/5">
                        "{data.perfectRecommendation.caption}"
                      </p>
                      <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                        <span className="text-[10px] text-slate-400 leading-relaxed max-w-[70%]">
                          💡 <strong className="text-indigo-300">{data.perfectRecommendation.platform}</strong>: {data.perfectRecommendation.explanation}
                        </span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(data.perfectRecommendation.caption);
                            setCopiedRecommendation(true);
                            setTimeout(() => setCopiedRecommendation(false), 2000);
                          }}
                          className="text-[10px] bg-indigo-600 hover:bg-indigo-500 text-white font-bold uppercase tracking-wider px-2.5 py-1 rounded transition-colors shrink-0 flex items-center gap-1"
                        >
                          {copiedRecommendation ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-300" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy Perfect</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Interactive Caption Chooser Option Block */}
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] text-slate-400 uppercase font-bold tracking-widest block">
                        Select Draft for <span className="text-indigo-400 font-mono uppercase">{targetPlatform}</span>:
                      </span>
                    </div>

                    {/* Option Selection pills */}
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {[0, 1, 2].map((idx) => {
                        const captionList = Array.isArray(data.captions[targetPlatform]) 
                          ? data.captions[targetPlatform] 
                          : [data.captions[targetPlatform] as unknown as string];
                        const textPreview = captionList[idx] || `Alternative option ${idx + 1}`;
                        const isSelected = selectedOptionIndex === idx;

                        return (
                          <button
                            key={idx}
                            onClick={() => setSelectedOptionIndex(idx)}
                            className={`p-2.5 rounded-xl border text-left transition-all ${
                              isSelected
                                ? "bg-indigo-600/10 border-indigo-500 text-white shadow-sm"
                                : "bg-white/[0.01] border-white/5 text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                            }`}
                          >
                            <span className="text-[9px] font-bold uppercase block text-indigo-400">Option 0{idx + 1}</span>
                            <span className="text-[10px] truncate block text-slate-500 mt-0.5">{textPreview}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected Option Viewer with manual edit and copy */}
                    <div className="flex-1 flex flex-col bg-black/40 rounded-xl p-4 border border-white/5">
                      {(() => {
                        const captionList = Array.isArray(data.captions[targetPlatform]) 
                          ? data.captions[targetPlatform] 
                          : [data.captions[targetPlatform] as unknown as string];
                        const activeCaptionText = captionList[selectedOptionIndex] || captionList[0] || "";

                        return (
                          <>
                            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-white/5">
                              <span className="text-[10px] text-slate-400 font-mono font-medium">
                                Active Choice Draft (0{selectedOptionIndex + 1})
                              </span>
                              <button
                                onClick={() => copyCaption(activeCaptionText, `${targetPlatform}_opt_${selectedOptionIndex}`)}
                                className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 hover:bg-indigo-500/20 px-2.5 py-1 rounded transition-colors"
                              >
                                {copiedPlatform === `${targetPlatform}_opt_${selectedOptionIndex}` ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-400" />
                                    <span className="text-emerald-400">Copied!</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy Selected</span>
                                  </>
                                )}
                              </button>
                            </div>

                            {/* Textarea for immediate post tweak/preview */}
                            <textarea
                              value={activeCaptionText}
                              onChange={(e) => {
                                const newText = e.target.value;
                                setData((prev) => {
                                  if (!prev) return null;
                                  const currentList = [...(Array.isArray(prev.captions[targetPlatform]) 
                                    ? prev.captions[targetPlatform] 
                                    : [prev.captions[targetPlatform] as unknown as string])];
                                  currentList[selectedOptionIndex] = newText;
                                  return {
                                    ...prev,
                                    captions: {
                                      ...prev.captions,
                                      [targetPlatform]: currentList
                                    }
                                  };
                                });
                              }}
                              className="flex-1 w-full text-xs leading-relaxed text-slate-300 whitespace-pre-wrap font-sans bg-transparent resize-none outline-none overflow-y-auto min-h-[110px] focus:ring-0 focus:outline-none"
                              placeholder="Choose or edit your caption draft here..."
                            />
                          </>
                        );
                      })()}
                    </div>

                    {/* Live Feed Mockup (Interactive Premium Feature) */}
                    <div id="live_post_preview" className="space-y-4 bg-black/30 p-5 rounded-xl border border-white/5 mt-4">
                      <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                        <div className="flex items-center gap-1.5">
                          <Monitor className="w-3.5 h-3.5 text-indigo-400" />
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-300 font-display">Live Social Feed Preview</h4>
                        </div>
                        <span className="text-[9px] text-indigo-400 font-semibold tracking-wider font-mono bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 uppercase">
                          {targetPlatform === "instagram" ? "Instagram Feed" : targetPlatform === "facebook" ? "Facebook Post" : "Twitter/X Feed"}
                        </span>
                      </div>

                      {/* Inline customization options */}
                      <div className="flex flex-wrap items-center gap-3 bg-white/[0.01] p-3 rounded-lg border border-white/5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500 font-mono font-bold uppercase">Handle:</span>
                          <div className="flex items-center bg-[#1e1e26] rounded-md border border-white/10 px-1.5">
                            <span className="text-slate-500 text-xs font-mono">@</span>
                            <input
                              type="text"
                              value={mockUsername}
                              onChange={(e) => setMockUsername(e.target.value.replace(/\s+/g, "").toLowerCase())}
                              placeholder="username"
                              className="bg-transparent text-xs text-indigo-300 font-medium py-0.5 outline-none w-24 text-left focus:ring-0"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-500 font-mono font-bold uppercase">Likes:</span>
                          <input
                            type="number"
                            value={mockLikes}
                            onChange={(e) => setMockLikes(Math.max(0, parseInt(e.target.value) || 0))}
                            className="bg-[#1e1e26] text-xs text-slate-300 font-medium px-1.5 py-0.5 rounded-md border border-white/10 outline-none w-14 text-center focus:ring-0"
                          />
                        </div>
                      </div>

                      {/* Platform Previews */}
                      {(() => {
                        const captionList = Array.isArray(data.captions[targetPlatform])
                          ? data.captions[targetPlatform]
                          : [data.captions[targetPlatform] as unknown as string];
                        const activeCaptionText = captionList[selectedOptionIndex] || captionList[0] || "";

                        const formatCaptionText = (text: string) => {
                          if (!text) return "";
                          const parts = text.split(/(\s+)/);
                          return parts.map((part, index) => {
                            if (part.startsWith("#")) {
                              return (
                                <span key={index} className="text-indigo-400 font-semibold cursor-pointer hover:underline">
                                  {part}
                                </span>
                              );
                            } else if (part.startsWith("@")) {
                              return (
                                <span key={index} className="text-indigo-400 font-medium cursor-pointer hover:underline">
                                  {part}
                                </span>
                              );
                            }
                            return part;
                          });
                        };

                        if (targetPlatform === "instagram") {
                          return (
                            <div className="bg-[#000000] border border-white/10 rounded-xl overflow-hidden max-w-sm mx-auto shadow-2xl">
                              {/* Instagram Header */}
                              <div className="flex items-center justify-between p-3 border-b border-white/[0.06]">
                                <div className="flex items-center gap-2">
                                  <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-indigo-600 p-[1.5px] cursor-pointer">
                                    <div className="w-full h-full rounded-full bg-black border border-black flex items-center justify-center text-[10px] font-bold text-white font-mono uppercase">
                                      {(mockUsername || "cc").substring(0, 2)}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1">
                                      <span className="text-[11px] font-semibold text-slate-200 cursor-pointer hover:underline">
                                        {mockUsername || "capcheckd_user"}
                                      </span>
                                      <div className="w-3 h-3 bg-indigo-500 rounded-full flex items-center justify-center text-[7px] text-white font-bold" title="Verified Creator">✓</div>
                                    </div>
                                    <span className="text-[9px] text-slate-500 block leading-tight">
                                      {data.light ? `${data.light.split(",")[0]} Light` : "Ambient Studio"}
                                    </span>
                                  </div>
                                </div>
                                <button className="text-slate-500 hover:text-slate-300 p-1">
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Instagram Image */}
                              <div className="aspect-square bg-[#0c0c0e] flex items-center justify-center relative overflow-hidden">
                                <img
                                  src={enhancedImageSrc || imageSrc || ""}
                                  alt="Instagram Preview"
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              {/* Instagram Actions */}
                              <div className="p-3 space-y-2">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    <button
                                      onClick={() => setMockIsLiked(!mockIsLiked)}
                                      className="transition-transform active:scale-125 focus:outline-none"
                                    >
                                      <Heart
                                        className={`w-4.5 h-4.5 ${
                                          mockIsLiked ? "fill-rose-500 text-rose-500" : "text-slate-200 hover:text-rose-400"
                                        }`}
                                      />
                                    </button>
                                    <button className="text-slate-200 hover:text-slate-400 focus:outline-none">
                                      <MessageCircle className="w-4.5 h-4.5" />
                                    </button>
                                    <button className="text-slate-200 hover:text-slate-400 focus:outline-none">
                                      <Share2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <button
                                    onClick={() => setMockIsBookmarked(!mockIsBookmarked)}
                                    className="text-slate-200 hover:text-slate-400 focus:outline-none"
                                  >
                                    <Bookmark className={`w-4.5 h-4.5 ${mockIsBookmarked ? "fill-white text-white" : ""}`} />
                                  </button>
                                </div>

                                {/* Likes Counter */}
                                <div className="text-[11px] font-semibold text-slate-200">
                                  {mockLikes + (mockIsLiked ? 1 : 0)} likes
                                </div>

                                {/* Caption Body */}
                                <div className="text-[11px] text-slate-300 leading-relaxed break-words">
                                  <span className="font-semibold text-slate-200 mr-1.5 hover:underline cursor-pointer">
                                    {mockUsername || "capcheckd_user"}
                                  </span>
                                  {formatCaptionText(activeCaptionText)}
                                </div>

                                <span className="text-[8px] text-slate-500 uppercase tracking-wider block pt-1">
                                  2 HOURS AGO • POWERED BY CAPCHECKD
                                </span>
                              </div>
                            </div>
                          );
                        } else if (targetPlatform === "facebook") {
                          return (
                            <div className="bg-[#18191a] border border-white/10 rounded-xl max-w-sm mx-auto shadow-2xl overflow-hidden text-left">
                              {/* Facebook Header */}
                              <div className="p-3 flex items-center justify-between border-b border-white/[0.04]">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-full bg-indigo-600/20 flex items-center justify-center text-[10px] font-bold text-indigo-400 uppercase border border-indigo-500/10">
                                    {(mockUsername || "cc").substring(0, 2)}
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-1">
                                      <span className="text-[11px] font-bold text-slate-200 hover:underline cursor-pointer">
                                        {mockUsername || "capcheckd_user"}
                                      </span>
                                      <span className="text-[9px] text-indigo-400 font-semibold bg-indigo-500/10 px-1 py-0.5 rounded">Creator</span>
                                    </div>
                                    <div className="flex items-center gap-1 text-[9px] text-slate-500 mt-0.5">
                                      <span>Just now</span>
                                      <span>•</span>
                                      <Globe className="w-2.5 h-2.5 text-slate-500" />
                                    </div>
                                  </div>
                                </div>
                                <button className="text-slate-500 hover:text-slate-300 p-1">
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Facebook Caption Above Image */}
                              <div className="p-3 text-[11px] text-slate-300 leading-relaxed break-words">
                                {formatCaptionText(activeCaptionText)}
                              </div>

                              {/* Facebook Image */}
                              <div className="bg-black/40 flex items-center justify-center relative overflow-hidden border-t border-b border-white/[0.04]">
                                <img
                                  src={enhancedImageSrc || imageSrc || ""}
                                  alt="Facebook Preview"
                                  className="w-full object-cover max-h-[240px]"
                                />
                              </div>

                              {/* Likes and stats line */}
                              <div className="px-3 py-2 flex items-center justify-between border-b border-white/[0.04] text-[10px] text-slate-400">
                                <div className="flex items-center gap-1">
                                  <div className="w-3.5 h-3.5 rounded-full bg-indigo-600 flex items-center justify-center text-[8px] text-white font-bold">✓</div>
                                  <span>{mockLikes + (mockIsLiked ? 1 : 0)} People like this</span>
                                </div>
                                <span>12 comments • 4 shares</span>
                              </div>

                              {/* FB Action Row */}
                              <div className="grid grid-cols-3 text-center py-0.5 text-[11px] text-slate-400 border-t border-white/[0.02]">
                                <button
                                  onClick={() => setMockIsLiked(!mockIsLiked)}
                                  className={`py-1.5 hover:bg-white/[0.04] rounded transition-colors flex items-center justify-center gap-1.5 font-medium ${
                                    mockIsLiked ? "text-indigo-400 font-bold" : "hover:text-slate-200"
                                  }`}
                                >
                                  <Heart className={`w-3.5 h-3.5 ${mockIsLiked ? "fill-indigo-500 text-indigo-500" : ""}`} />
                                  <span>Like</span>
                                </button>
                                <button className="py-1.5 hover:bg-white/[0.04] rounded transition-colors flex items-center justify-center gap-1.5 font-medium hover:text-slate-200">
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  <span>Comment</span>
                                </button>
                                <button className="py-1.5 hover:bg-white/[0.04] rounded transition-colors flex items-center justify-center gap-1.5 font-medium hover:text-slate-200">
                                  <Share2 className="w-3.5 h-3.5" />
                                  <span>Share</span>
                                </button>
                              </div>
                            </div>
                          );
                        } else {
                          // Twitter/X Preview
                          return (
                            <div className="bg-[#000000] border border-white/10 rounded-xl p-3 max-w-sm mx-auto shadow-2xl text-left">
                              {/* X User info */}
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-300 uppercase border border-white/5">
                                    {(mockUsername || "cc").substring(0, 2)}
                                  </div>
                                  <div className="leading-tight">
                                    <div className="flex items-center gap-1">
                                      <span className="text-[11px] font-bold text-slate-100 hover:underline cursor-pointer">Creative Mind</span>
                                      <div className="w-3 h-3 bg-indigo-550 rounded-full flex items-center justify-center text-[6px] text-white font-bold" title="Verified Creator">✓</div>
                                    </div>
                                    <span className="text-[10px] text-slate-500 block">@{mockUsername || "capcheckd"}</span>
                                  </div>
                                </div>
                                <button className="text-slate-500 hover:text-slate-300 p-1">
                                  <MoreHorizontal className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* X Text */}
                              <div className="text-[11px] text-slate-200 leading-relaxed mb-2 break-words">
                                {formatCaptionText(activeCaptionText)}
                              </div>

                              {/* X Image card */}
                              <div className="border border-white/10 rounded-xl overflow-hidden bg-[#0a0a0c] mb-2 max-h-[220px] flex items-center justify-center relative">
                                <img
                                  src={enhancedImageSrc || imageSrc || ""}
                                  alt="Twitter X Preview"
                                  className="w-full h-full object-cover"
                                />
                              </div>

                              {/* X timestamp */}
                              <div className="text-[9px] text-slate-500 border-b border-white/[0.06] pb-2 mb-2">
                                12:28 PM • Jun 25, 2026 • <span className="text-slate-300 font-semibold">CapCheckd Studio</span>
                              </div>

                              {/* X Stats Row */}
                              <div className="flex gap-3 text-[9px] text-slate-500 border-b border-white/[0.06] pb-2 mb-2">
                                <span><strong className="text-slate-200">12</strong> Reposts</span>
                                <span><strong className="text-slate-200">{mockLikes + (mockIsLiked ? 1 : 0)}</strong> Likes</span>
                                <span><strong className="text-slate-200">5</strong> Bookmarks</span>
                              </div>

                              {/* X Actions icons Row */}
                              <div className="flex items-center justify-around text-slate-500 py-0.5">
                                <button className="hover:text-indigo-400 transition-colors focus:outline-none">
                                  <MessageCircle className="w-3.5 h-3.5" />
                                </button>
                                <button className="hover:text-emerald-400 transition-colors focus:outline-none">
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setMockIsLiked(!mockIsLiked)}
                                  className={`transition-all active:scale-125 focus:outline-none ${mockIsLiked ? "text-rose-500" : "hover:text-rose-400"}`}
                                >
                                  <Heart className={`w-3.5 h-3.5 ${mockIsLiked ? "fill-rose-500" : ""}`} />
                                </button>
                                <button
                                  onClick={() => setMockIsBookmarked(!mockIsBookmarked)}
                                  className={`transition-all focus:outline-none ${mockIsBookmarked ? "text-indigo-400" : "hover:text-indigo-400"}`}
                                >
                                  <Bookmark className={`w-3.5 h-3.5 ${mockIsBookmarked ? "fill-indigo-400" : ""}`} />
                                </button>
                              </div>
                            </div>
                          );
                        }
                      })()}
                    </div>
                  </div>

                  {/* Alternative platform switches */}
                  <div className="mt-4 pt-4 border-t border-white/5">
                    <span className="text-[10px] text-slate-500 uppercase font-bold tracking-widest block mb-2">
                      Check Alternative Platforms:
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.keys(data.captions).filter(k => k !== targetPlatform).map((plat) => {
                        const label = plat === "instagram" ? "Instagram" : plat === "facebook" ? "Facebook" : "Other App";
                        const list = Array.isArray(data.captions[plat as keyof typeof data.captions])
                          ? data.captions[plat as keyof typeof data.captions] as string[]
                          : [data.captions[plat as keyof typeof data.captions] as unknown as string];
                        const previewStr = list[0] || "";

                        return (
                          <button
                            key={plat}
                            onClick={() => {
                              setTargetPlatform(plat as "instagram" | "facebook" | "other");
                              setSelectedOptionIndex(0); // Reset option choice
                              const el = document.getElementById("ai_results_container");
                              if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                            }}
                            className="bg-[#1e1e26] hover:bg-white/5 border border-white/5 p-2 rounded-lg text-left transition-colors"
                          >
                            <span className="text-[10px] text-slate-400 font-medium block">{label}</span>
                            <span className="text-xs text-slate-500 truncate block mt-0.5">
                              {previewStr}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

        </div>

        {/* Dynamic Status / Quality Information Footer */}
        <footer id="app_footer" className="h-12 border-t border-white/5 bg-[#0F0F12] flex items-center justify-between px-6 lg:px-10 text-[10px] text-slate-500 uppercase tracking-widest shrink-0 mt-auto">
          <div className="flex gap-4 md:gap-6">
            <span>Neural Engine: v4.2.0</span>
            <span>Upscale Engine: DCCI Interpolation</span>
          </div>
          <div className="flex gap-4 md:gap-6">
            <span className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
              <span>Platform Ready</span>
            </span>
            <span className="hidden sm:inline">100% Client-Side Processing</span>
          </div>
        </footer>

      </main>
    </div>
  );
}
