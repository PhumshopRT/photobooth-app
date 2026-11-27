import React, { useEffect, useMemo, useState } from 'react';
import {
  BUILTIN_STICKERS,
  DEFAULT_CLOUD_CONFIG,
  DEFAULT_FRAMES,
  DEFAULT_LANDING_CONFIG,
  DEFAULT_PHOTO_CONFIG,
  DEFAULT_STICKERS,
} from './config/defaults.js';
import {
  STORAGE_KEYS,
  getMergedFrames,
  getMergedTemplates,
  useLocalStorage,
} from './lib/storage.js';
import HomeView from './views/HomeView.jsx';
import CaptureView from './views/CaptureView.jsx';
import SelectPhotosView from './views/SelectPhotosView.jsx';
import DecorateView from './views/DecorateView.jsx';
import ShareView from './views/ShareView.jsx';
import DownloadView from './views/DownloadView.jsx';
import AdminView from './views/AdminView.jsx';

export default function App() {
  const [view, setView] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('download') === '1' ? 'download' : 'home';
  });

  // Persistent Admin & Studio Configs (100% compatible with existing localStorage keys)
  const [cloudConfig, setCloudConfig, cloudSaveError] = useLocalStorage(
    STORAGE_KEYS.cloud,
    DEFAULT_CLOUD_CONFIG
  );
  const [customFrames, setCustomFrames, framesSaveError] = useLocalStorage(
    STORAGE_KEYS.frames,
    DEFAULT_FRAMES
  );
  const [customStickers, setCustomStickers, stickersSaveError] = useLocalStorage(
    STORAGE_KEYS.stickers,
    DEFAULT_STICKERS
  );
  const [enabledBuiltinStickerIds, setEnabledBuiltinStickerIds] = useLocalStorage(
    STORAGE_KEYS.enabledBuiltinStickers,
    BUILTIN_STICKERS.map((s) => s.id)
  );
  const [landingConfig, setLandingConfig, landingSaveError] = useLocalStorage(
    STORAGE_KEYS.landing,
    DEFAULT_LANDING_CONFIG
  );
  const [photoConfig, setPhotoConfig, photoSaveError] = useLocalStorage(
    STORAGE_KEYS.photo,
    DEFAULT_PHOTO_CONFIG
  );
  const [customLayouts, setCustomLayouts, layoutsSaveError] = useLocalStorage(
    STORAGE_KEYS.customLayouts,
    []
  );
  const adminSaveError =
    landingSaveError ||
    framesSaveError ||
    stickersSaveError ||
    layoutsSaveError ||
    photoSaveError ||
    cloudSaveError;

  // Merge defaults + admin overrides safely
  const templates = useMemo(() => getMergedTemplates(customLayouts), [customLayouts]);
  const frames = useMemo(() => getMergedFrames(customFrames), [customFrames]);

  // Active Session State
  const [selectedTemplateId, setSelectedTemplateId] = useState(() => templates[0]?.id || 'vintage_strip');
  const [timerSeconds, setTimerSeconds] = useState(() => Number(landingConfig?.defaultTimer) || 5);
  const [capturedRawPhotos, setCapturedRawPhotos] = useState([]);
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [timelapseBlob, setTimelapseBlob] = useState(null);
  const [finalImage, setFinalImage] = useState('');

  const activeTemplate = useMemo(
    () =>
      templates.find((t) => t.id === selectedTemplateId && t.enabled !== false) ||
      templates.find((t) => t.enabled !== false) ||
      templates[0],
    [templates, selectedTemplateId]
  );

  const activeFrame = useMemo(
    () => frames.find((f) => f.id === activeTemplate?.frameId) || frames[0],
    [frames, activeTemplate]
  );

  // Sync Google Font
  useEffect(() => {
    const font = landingConfig?.fontFamily || 'Kanit';
    document.body.style.fontFamily = `'${font}', sans-serif`;
    const linkId = `font-${font}`;
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?family=${font.replace(/ /g, '+')}:wght@400;500;600;700&display=swap`;
      document.head.appendChild(link);
    }
  }, [landingConfig?.fontFamily]);

  const resetSession = () => {
    setCapturedRawPhotos([]);
    setSelectedPhotos([]);
    setTimelapseBlob(null);
    setFinalImage('');
    setView('home');
  };

  if (view === 'download') {
    return <DownloadView landingConfig={landingConfig} />;
  }

  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-zinc-100 flex flex-col">
      {view === 'home' && (
        <HomeView
          templates={templates}
          frames={frames}
          selectedTemplate={activeTemplate}
          onSelectTemplate={(tpl) => setSelectedTemplateId(tpl.id)}
          timerSeconds={timerSeconds}
          onChangeTimer={setTimerSeconds}
          landingConfig={landingConfig}
          photoConfig={photoConfig}
          onStart={(tpl) => {
            setSelectedTemplateId(tpl.id);
            setCapturedRawPhotos([]);
            setSelectedPhotos([]);
            setTimelapseBlob(null);
            setView('capture');
          }}
          onOpenAdmin={() => setView('admin')}
        />
      )}

      {view === 'capture' && (
        <CaptureView
          template={activeTemplate}
          timerSeconds={timerSeconds}
          photoConfig={photoConfig}
          onComplete={(rawShots, videoBlob) => {
            setCapturedRawPhotos(rawShots);
            setTimelapseBlob(videoBlob);
            setView('select');
          }}
          onBack={() => setView('home')}
        />
      )}

      {view === 'select' && (
        <SelectPhotosView
          template={activeTemplate}
          frame={activeFrame}
          photos={capturedRawPhotos}
          photoConfig={photoConfig}
          landingConfig={landingConfig}
          onRetakeAll={() => {
            setCapturedRawPhotos([]);
            setTimelapseBlob(null);
            setView('capture');
          }}
          onConfirm={(pickedPhotos) => {
            setSelectedPhotos(pickedPhotos);
            setView('decorate');
          }}
        />
      )}

      {view === 'decorate' && (
        <DecorateView
          template={activeTemplate}
          templates={templates}
          frames={frames}
          availableStickers={customStickers}
          enabledBuiltinStickerIds={enabledBuiltinStickerIds}
          selectedPhotos={selectedPhotos}
          initialPhotoConfig={photoConfig}
          landingConfig={landingConfig}
          onBackToSelect={() => setView('select')}
          onExportSuccess={(dataUrl) => {
            setFinalImage(dataUrl);
            setView('share');
          }}
        />
      )}

      {view === 'share' && (
        <ShareView
          image={finalImage}
          videoBlob={timelapseBlob}
          cloudConfig={cloudConfig}
          landingConfig={landingConfig}
          onDone={resetSession}
        />
      )}

      {view === 'admin' && (
        <AdminView
          templates={templates}
          customLayouts={customLayouts}
          setCustomLayouts={setCustomLayouts}
          frames={frames}
          setFrames={setCustomFrames}
          stickers={customStickers}
          setStickers={setCustomStickers}
          enabledBuiltinStickerIds={enabledBuiltinStickerIds}
          setEnabledBuiltinStickerIds={setEnabledBuiltinStickerIds}
          landingConfig={landingConfig}
          setLandingConfig={setLandingConfig}
          landingSaveError={adminSaveError}
          photoConfig={photoConfig}
          setPhotoConfig={setPhotoConfig}
          cloudConfig={cloudConfig}
          setCloudConfig={setCloudConfig}
          onBack={() => setView('home')}
        />
      )}
    </div>
  );
}
