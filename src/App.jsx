import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUILTIN_STICKERS,
  DEFAULT_CLOUD_CONFIG,
  DEFAULT_FRAMES,
  DEFAULT_LANDING_CONFIG,
  DEFAULT_PHOTO_CONFIG,
  DEFAULT_STICKERS,
  DEFAULT_SYNC_CONFIG,
} from './config/defaults.js';
import {
  fetchCloudBoothConfig,
  pushCloudBoothConfig,
  subscribeCloudBoothConfig,
} from './lib/cloudSync.js';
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
  const viewRef = useRef(view);
  viewRef.current = view;

  // Cloudinary config is permanently locked to the store account defaults
  const cloudConfig = DEFAULT_CLOUD_CONFIG;

  // Persistent Admin & Studio Configs (100% compatible with existing localStorage keys)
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
    landingSaveError || framesSaveError || stickersSaveError || layoutsSaveError || photoSaveError;

  // Merge defaults + admin overrides safely
  const templates = useMemo(() => getMergedTemplates(customLayouts), [customLayouts]);
  const frames = useMemo(() => getMergedFrames(customFrames), [customFrames]);

  // Active Session State
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    () => landingConfig?.defaultTemplateId || templates[0]?.id || 'vintage_strip'
  );
  const [timerSeconds, setTimerSeconds] = useState(() => Number(landingConfig?.defaultTimer) || 5);
  const [capturedRawPhotos, setCapturedRawPhotos] = useState([]);
  const [selectedPhotos, setSelectedPhotos] = useState([]);
  const [timelapseBlob, setTimelapseBlob] = useState(null);
  const [finalImage, setFinalImage] = useState('');

  // Cross-Device Firebase Sync State
  const [syncStatus, setSyncStatus] = useState('syncing'); // 'syncing' | 'synced' | 'empty' | 'saving' | 'error'
  const [lastSyncedAt, setLastSyncedAt] = useState(0);
  const [syncError, setSyncError] = useState('');

  const clientIdRef = useRef(`booth_${Math.random().toString(36).slice(2, 10)}`);
  const lastPushedAtRef = useRef(0);
  const lastAppliedSigRef = useRef('');
  const userInteractedHomeRef = useRef(false);
  const pushTimerRef = useRef(null);
  const latestSyncRef = useRef(null);
  latestSyncRef.current = {
    customFrames,
    customStickers,
    enabledBuiltinStickerIds,
    landingConfig,
    photoConfig,
    customLayouts,
  };

  const applyRemoteConfig = useCallback(
    (remote) => {
      if (!remote || typeof remote !== 'object') return false;
      const remoteTs = Number(remote.updatedAt) || 0;
      const sig = `${remote.clientId || ''}:${remoteTs}`;
      if (remote.clientId && remote.clientId === clientIdRef.current && remoteTs <= lastPushedAtRef.current) {
        return false;
      }
      if (sig && sig !== ':0' && sig === lastAppliedSigRef.current) {
        return false;
      }

      lastAppliedSigRef.current = sig;
      const nextFrames =
        Array.isArray(remote.customFrames) && remote.customFrames.length > 0
          ? remote.customFrames
          : DEFAULT_FRAMES;
      const nextStickers = Array.isArray(remote.customStickers)
        ? remote.customStickers
        : DEFAULT_STICKERS;
      const nextEnabledIds =
        remote.enabledBuiltinStickerIds === null
          ? BUILTIN_STICKERS.map((s) => s.id)
          : Array.isArray(remote.enabledBuiltinStickerIds)
            ? remote.enabledBuiltinStickerIds
            : BUILTIN_STICKERS.map((s) => s.id);
      const nextLayouts = Array.isArray(remote.customLayouts) ? remote.customLayouts : [];
      const nextLanding = remote.landingConfig
        ? { ...DEFAULT_LANDING_CONFIG, ...remote.landingConfig }
        : DEFAULT_LANDING_CONFIG;
      const nextPhoto = remote.photoConfig
        ? { ...DEFAULT_PHOTO_CONFIG, ...remote.photoConfig }
        : DEFAULT_PHOTO_CONFIG;

      latestSyncRef.current = {
        customFrames: nextFrames,
        customStickers: nextStickers,
        enabledBuiltinStickerIds: nextEnabledIds,
        landingConfig: nextLanding,
        photoConfig: nextPhoto,
        customLayouts: nextLayouts,
      };

      setCustomFrames(nextFrames);
      setCustomStickers(nextStickers);
      setEnabledBuiltinStickerIds(nextEnabledIds);
      setCustomLayouts(nextLayouts);
      setLandingConfig(nextLanding);
      setPhotoConfig(nextPhoto);

      if (viewRef.current === 'home' && !userInteractedHomeRef.current) {
        if (nextLanding?.defaultTimer) {
          setTimerSeconds(Number(nextLanding.defaultTimer) || 5);
        }
        if (nextLanding?.defaultTemplateId) {
          const mergedTpls = getMergedTemplates(nextLayouts);
          const match = mergedTpls.find(
            (t) => t.id === nextLanding.defaultTemplateId && t.enabled !== false
          );
          if (match) setSelectedTemplateId(match.id);
        }
      }

      setLastSyncedAt(remoteTs || Date.now());
      setSyncStatus('synced');
      setSyncError('');
      return true;
    },
    [
      setCustomFrames,
      setCustomLayouts,
      setCustomStickers,
      setEnabledBuiltinStickerIds,
      setLandingConfig,
      setPhotoConfig,
    ]
  );

  const pullFromCloud = useCallback(
    async ({ silent = false } = {}) => {
      if (!DEFAULT_SYNC_CONFIG.firebaseDbUrl) return null;
      if (!silent) {
        setSyncStatus('syncing');
        setSyncError('');
      }
      try {
        const remote = await fetchCloudBoothConfig(DEFAULT_SYNC_CONFIG.firebaseDbUrl);
        if (remote) {
          applyRemoteConfig(remote);
        } else {
          setSyncStatus('empty');
          setSyncError('');
        }
        return remote;
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err?.message || 'เชื่อมต่อ Cloud ไม่สำเร็จ');
        return null;
      }
    },
    [applyRemoteConfig]
  );

  const pushNowToCloud = useCallback(
    async (snapshotOverride = null) => {
      if (!DEFAULT_SYNC_CONFIG.firebaseDbUrl) return null;
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
        pushTimerRef.current = null;
      }
      const snapshot = snapshotOverride || latestSyncRef.current;
      if (!snapshot) return null;

      setSyncStatus('saving');
      setSyncError('');
      try {
        const result = await pushCloudBoothConfig(snapshot, cloudConfig, {
          dbUrl: DEFAULT_SYNC_CONFIG.firebaseDbUrl,
          clientId: clientIdRef.current,
        });
        const remoteTs = result.remote?.updatedAt || Date.now();
        lastPushedAtRef.current = Math.max(lastPushedAtRef.current, remoteTs);
        lastAppliedSigRef.current = `${clientIdRef.current}:${remoteTs}`;

        if (result.migratedState) {
          const m = result.migratedState;
          latestSyncRef.current = m;
          setCustomFrames(m.customFrames);
          setCustomStickers(m.customStickers);
          setLandingConfig(m.landingConfig);
        }

        setLastSyncedAt(remoteTs);
        setSyncStatus('synced');
        return result;
      } catch (err) {
        setSyncStatus('error');
        setSyncError(err?.message || 'ซิงก์ขึ้น Cloud ไม่สำเร็จ');
        return null;
      }
    },
    [cloudConfig, setCustomFrames, setCustomStickers, setLandingConfig]
  );

  const scheduleCloudPush = useCallback(() => {
    if (pushTimerRef.current) {
      clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = setTimeout(() => {
      pushTimerRef.current = null;
      pushNowToCloud();
    }, 300);
  }, [pushNowToCloud]);

  const makeSyncedSetter = useCallback(
    (key, rawSetter) => (nextOrUpdater) => {
      const currentSnap = latestSyncRef.current || {};
      const nextVal =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(currentSnap[key]) : nextOrUpdater;
      latestSyncRef.current = { ...currentSnap, [key]: nextVal };
      rawSetter(nextVal);
      scheduleCloudPush();
    },
    [scheduleCloudPush]
  );

  const syncedSetCustomLayouts = useMemo(
    () => makeSyncedSetter('customLayouts', setCustomLayouts),
    [makeSyncedSetter, setCustomLayouts]
  );
  const syncedSetCustomFrames = useMemo(
    () => makeSyncedSetter('customFrames', setCustomFrames),
    [makeSyncedSetter, setCustomFrames]
  );
  const syncedSetCustomStickers = useMemo(
    () => makeSyncedSetter('customStickers', setCustomStickers),
    [makeSyncedSetter, setCustomStickers]
  );
  const syncedSetEnabledBuiltinStickerIds = useMemo(
    () => makeSyncedSetter('enabledBuiltinStickerIds', setEnabledBuiltinStickerIds),
    [makeSyncedSetter, setEnabledBuiltinStickerIds]
  );
  const syncedSetLandingConfig = useMemo(
    () => makeSyncedSetter('landingConfig', setLandingConfig),
    [makeSyncedSetter, setLandingConfig]
  );
  const syncedSetPhotoConfig = useMemo(
    () => makeSyncedSetter('photoConfig', setPhotoConfig),
    [makeSyncedSetter, setPhotoConfig]
  );

  const applyRemoteRef = useRef(applyRemoteConfig);
  const pullFromCloudRef = useRef(pullFromCloud);
  applyRemoteRef.current = applyRemoteConfig;
  pullFromCloudRef.current = pullFromCloud;

  // Initial hydrate + Real-time SSE listener + resume refetch for mobile/iPad
  useEffect(() => {
    pullFromCloudRef.current({ silent: true });

    const unsubscribe = subscribeCloudBoothConfig(DEFAULT_SYNC_CONFIG.firebaseDbUrl, {
      onData: (remote) => {
        applyRemoteRef.current(remote);
      },
      onError: () => {
        // Silent retry handled by EventSource & focus refresh
      },
    });

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        pullFromCloudRef.current({ silent: true });
      }
    };
    window.addEventListener('focus', handleResume);
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleResume);
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (pushTimerRef.current) {
        clearTimeout(pushTimerRef.current);
      }
    };
  }, []);

  // Refresh latest shared settings whenever returning to home & gently poll while idle on kiosk
  useEffect(() => {
    if (view !== 'home') return undefined;
    pullFromCloudRef.current({ silent: true });
    const id = setInterval(() => {
      pullFromCloudRef.current({ silent: true });
    }, 20000);
    return () => clearInterval(id);
  }, [view]);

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

  const syncHomeSelectionsToDefaults = useCallback(
    (cfg = landingConfig, tplList = templates) => {
      userInteractedHomeRef.current = false;
      setTimerSeconds(Number(cfg?.defaultTimer) || 5);
      const defId = cfg?.defaultTemplateId;
      const valid =
        tplList.find((t) => t.id === defId && t.enabled !== false) ||
        tplList.find((t) => t.enabled !== false) ||
        tplList[0];
      if (valid) setSelectedTemplateId(valid.id);
    },
    [landingConfig, templates]
  );

  const resetSession = () => {
    setCapturedRawPhotos([]);
    setSelectedPhotos([]);
    setTimelapseBlob(null);
    setFinalImage('');
    syncHomeSelectionsToDefaults();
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
          onSelectTemplate={(tpl) => {
            userInteractedHomeRef.current = true;
            setSelectedTemplateId(tpl.id);
          }}
          timerSeconds={timerSeconds}
          onChangeTimer={(sec) => {
            userInteractedHomeRef.current = true;
            setTimerSeconds(sec);
          }}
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
          timelapseSpeed={Number(photoConfig?.timelapseSpeed) || 2}
          cloudConfig={cloudConfig}
          landingConfig={landingConfig}
          onDone={resetSession}
        />
      )}

      {view === 'admin' && (
        <AdminView
          templates={templates}
          customLayouts={customLayouts}
          setCustomLayouts={syncedSetCustomLayouts}
          frames={frames}
          setFrames={syncedSetCustomFrames}
          stickers={customStickers}
          setStickers={syncedSetCustomStickers}
          enabledBuiltinStickerIds={enabledBuiltinStickerIds}
          setEnabledBuiltinStickerIds={syncedSetEnabledBuiltinStickerIds}
          landingConfig={landingConfig}
          setLandingConfig={syncedSetLandingConfig}
          landingSaveError={adminSaveError}
          photoConfig={photoConfig}
          setPhotoConfig={syncedSetPhotoConfig}
          cloudConfig={cloudConfig}
          syncState={{
            status: syncStatus,
            lastSyncedAt,
            error: syncError,
            dbUrl: DEFAULT_SYNC_CONFIG.firebaseDbUrl,
            onPullNow: () => pullFromCloud({ silent: false }),
            onPushNow: () => pushNowToCloud(),
          }}
          onBack={() => {
            syncHomeSelectionsToDefaults();
            setView('home');
          }}
        />
      )}
    </div>
  );
}
