import React, { useEffect, useRef } from 'react';
import './YouTubePlayer.css';
import { PROGRESS_SAVE_INTERVAL_MS, embedUrl, progressSnapshot, resumePoint } from '../utils/videos';
import { loadYouTubeIframeApi } from '../utils/youtubeIframeApi';

const ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';

/**
 * YouTube's embedded player. The iframe is made by hand because the IFrame API
 * takes it over, so React must not manage it too. It plays even when the API
 * script is blocked; only resume-saving and error messages need the script.
 *
 * `video`, `onProgress` and `onError` must stay the same objects while a video
 * is open: changing one rebuilds the player.
 */
const YouTubePlayer = ({ video, onProgress, onError }) => {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    const resume = resumePoint(video);
    const isPlaylist = video.kind === 'playlist';

    const frame = document.createElement('iframe');
    frame.title = video.title;
    frame.allow = ALLOW;
    frame.allowFullscreen = true;
    // YouTube refuses to play (error 153) if it cannot see which site is asking.
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = embedUrl(video, {
      origin: window.location.origin,
      startSeconds: isPlaylist ? 0 : resume?.positionSeconds,
    });
    host.appendChild(frame);

    let player = null;
    let timer = null;
    let disposed = false;
    // Nothing is saved until the viewer presses play, so merely opening a video
    // never overwrites where they stopped last time.
    let hasPlayed = false;

    const report = ({ ended = false, final = false } = {}) => {
      if (!hasPlayed || !player?.getCurrentTime) return;
      const snapshot = progressSnapshot({
        kind: video.kind,
        position: player.getCurrentTime(),
        duration: player.getDuration(),
        playlistIndex: isPlaylist ? player.getPlaylistIndex() : 0,
        playlistLength: isPlaylist ? player.getPlaylist()?.length ?? 0 : 0,
        ended,
      });
      if (snapshot) onProgress(snapshot, { final });
    };

    const stopTimer = () => {
      window.clearInterval(timer);
      timer = null;
    };

    const startPlaying = () => {
      hasPlayed = true;
      if (!timer) timer = window.setInterval(() => report(), PROGRESS_SAVE_INTERVAL_MS);
    };

    loadYouTubeIframeApi()
      .then((YT) => {
        if (disposed) return;
        player = new YT.Player(frame, {
          events: {
            onReady: () => {
              if (player.getPlayerState() === YT.PlayerState.PLAYING) {
                startPlaying();
              } else if (isPlaylist && resume) {
                // `start` in the address does not work for playlists.
                player.cuePlaylist({
                  listType: 'playlist',
                  list: video.youtubeId,
                  index: resume.playlistIndex,
                  startSeconds: resume.positionSeconds,
                });
              }
            },
            onStateChange: ({ data }) => {
              if (data === YT.PlayerState.PLAYING) {
                startPlaying();
              } else if (data === YT.PlayerState.PAUSED) {
                stopTimer();
                report();
              } else if (data === YT.PlayerState.ENDED) {
                stopTimer();
                report({ ended: true });
                hasPlayed = false;
              }
            },
            onError: ({ data }) => onError(data),
          },
        });
      })
      .catch(() => {
        // The plain iframe still plays.
      });

    const flush = () => report({ final: true });
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', flushWhenHidden);
    window.addEventListener('pagehide', flush);

    return () => {
      flush();
      disposed = true;
      stopTimer();
      document.removeEventListener('visibilitychange', flushWhenHidden);
      window.removeEventListener('pagehide', flush);
      player?.destroy?.();
      host.replaceChildren();
    };
  }, [video, onProgress, onError]);

  return <div className="video-player" ref={hostRef} />;
};

export default YouTubePlayer;
