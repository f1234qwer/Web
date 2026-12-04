import { useEffect, useRef, useState } from 'react';
import videojs from 'video.js';
import 'video.js/dist/video-js.css';
import korean from 'video.js/dist/lang/ko.json';
import { History } from 'lucide-react';
import { api } from '../../api/client.js';
import { LearningState } from './LearningUI.jsx';

// A quick return to this lesson must wait for its previous position write
// before requesting the stored position.
const pendingWrites = new Map();
videojs.addLanguage('ko', korean);

function saveProgress(key, path, positionSeconds) {
  const previous = pendingWrites.get(key);
  const write = (previous ?? Promise.resolve())
    .catch(() => {})
    .then(() => api(path, { method: 'PUT', body: { positionSeconds }, keepalive: true }));
  pendingWrites.set(key, write);
  const clear = () => { if (pendingWrites.get(key) === write) pendingWrites.delete(key); };
  void write.then(clear, clear);
  return write;
}

function timeLabel(seconds) {
  const rounded = Math.floor(seconds);
  const minutes = Math.floor(rounded / 60);
  const remainder = String(rounded % 60).padStart(2, '0');
  return minutes + ':' + remainder;
}

export default function LessonPlayer({ lessonUrl, videoUrl, userId, progressEnabled }) {
  const path = lessonUrl + '/progress';
  const saveKey = userId + ':' + path;
  const [restore, setRestore] = useState(null);
  const [tryAgain, setTryAgain] = useState(0);
  const [proceed, setProceed] = useState(false);

  useEffect(() => {
    if (!progressEnabled || proceed) return;
    const controller = new AbortController();
    async function load() {
      try {
        await pendingWrites.get(saveKey)?.catch(() => {});
        if (controller.signal.aborted) return;
        const progress = await api(path, { signal: controller.signal });
        if (!controller.signal.aborted) setRestore({ time: Number(progress.positionSeconds) || 0 });
      } catch (error) {
        if (!controller.signal.aborted) setRestore({ error });
      }
    }
    void load();
    return () => controller.abort();
  }, [path, saveKey, progressEnabled, tryAgain, proceed]);

  if (progressEnabled && !restore) {
    return <div className="lp-video-shell lp-video-state"><LearningState loading /></div>;
  }
  if (restore?.error && !proceed) {
    return (
      <div className="lp-video-shell lp-video-state">
        <LearningState error={restore.error} title="이전 시청 위치를 불러오지 못했어요." retry={() => {
          setRestore(null);
          setTryAgain((value) => value + 1);
        }} />
        <button className="lp-button lp-secondary" type="button" onClick={() => setProceed(true)}>영상 재생</button>
      </div>
    );
  }

  return <ManagedVideo videoUrl={videoUrl} path={path} saveKey={saveKey}
    initialPosition={restore?.time ?? 0} trackPosition={progressEnabled && !proceed} />;
}

function ManagedVideo({ videoUrl, path, saveKey, initialPosition, trackPosition }) {
  const container = useRef(null);
  const [saveError, setSaveError] = useState('');
  const [mediaError, setMediaError] = useState(false);
  const [resumePosition, setResumePosition] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const video = document.createElement('video-js');
    video.classList.add('vjs-big-play-centered');
    container.current.appendChild(video);
    const player = videojs(video, {
      controls: true,
      autoplay: false,
      playsinline: true,
      preload: 'metadata',
      language: 'ko',
      fluid: true,
      playbackRates: [0.75, 1, 1.25, 1.5, 2],
    });

    let alive = true;
    let played = false;
    let ready = false;
    let lastPosition = initialPosition;

    function remember() {
      if (!trackPosition || !ready || !played) return;
      const position = player.currentTime();
      if (!Number.isFinite(position) || position < 0 || Math.abs(lastPosition - position) < 0.05) return;
      const last = lastPosition;
      lastPosition = position;
      void saveProgress(saveKey, path, Math.round(position * 1000) / 1000).then(
        () => { if (alive) setSaveError(''); },
        () => {
          if (lastPosition === position) lastPosition = last;
          if (alive) setSaveError('시청 위치를 저장하지 못했어요. 재생 중 다시 시도합니다.');
        },
      );
    }

    player.one('loadedmetadata', () => {
      const duration = player.duration();
      const target = Number.isFinite(duration)
        ? Math.min(Math.max(initialPosition, 0), duration)
        : Math.max(initialPosition, 0);
      lastPosition = target;
      if (target <= 0 || Math.abs(player.currentTime() - target) < 0.01) {
        ready = true;
        return;
      }
      player.one('seeked', () => {
        ready = true;
        if (alive) setResumePosition(target);
      });
      player.currentTime(target);
    });
    player.on('play', () => { played = true; });
    player.on('pause', remember);
    player.on('ended', remember);
    player.on('error', () => { if (alive) setMediaError(true); });
    player.src({ src: videoUrl, type: 'video/mp4' });

    const interval = trackPosition ? window.setInterval(() => { if (!player.paused()) remember(); }, 10000) : null;
    const handleVisibility = () => { if (document.visibilityState === 'hidden') remember(); };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      alive = false;
      if (interval !== null) window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      remember();
      player.off('pause', remember);
      player.off('ended', remember);
      if (!player.isDisposed()) player.dispose();
    };
  }, [path, saveKey, initialPosition, trackPosition, videoUrl, attempt]);

  return (
    <>
      <div className="lp-video-shell" data-vjs-player>
        <div ref={container} />
      </div>
      {mediaError && (
        <p className="lp-error lp-video-feedback" role="alert">
          영상을 불러오지 못했어요.
          <button className="lp-button lp-secondary" type="button" onClick={() => {
            setMediaError(false);
            setResumePosition(0);
            setAttempt((value) => value + 1);
          }}>다시 시도</button>
        </p>
      )}
      {!trackPosition && initialPosition === 0 && <span className="lp-visually-hidden">시청 위치 자동 복원 없이 재생합니다.</span>}
      {resumePosition > 0 && <p className="lp-resume" role="status"><History size={16} aria-hidden="true" />이전 시청 위치 {timeLabel(resumePosition)}에서 이어보기</p>}
      {saveError && <p className="lp-error" role="alert">{saveError}</p>}
    </>
  );
}
