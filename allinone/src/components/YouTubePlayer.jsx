import React, { useEffect, useRef } from 'react';
import './YouTubePlayer.css';
import {
  PROGRESS_SAVE_INTERVAL_MS,
  createProgressSaver,
  embedUrl,
  progressSnapshot,
  reachablePoint,
  resumePoint,
} from '../utils/videos';
import { loadYouTubeIframeApi } from '../utils/youtubeIframeApi';

const ALLOW = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';

/**
 * YouTube's embedded player. The iframe is made by hand because the IFrame API
 * takes it over, so React must not manage it too. It plays even when the API
 * script is blocked; only resume-saving and error messages need the script.
 *
 * `onProgress(snapshot, { final })` returns a promise that rejects if the save
 * failed. `onError(code)` gets null once something plays again.
 * `onPlaylistResume(point)` reports where a playlist was moved back to.
 *
 * The props must stay the same objects while a video is open: changing one
 * rebuilds the player.
 */
const YouTubePlayer = ({ video, onProgress, onError, onPlaylistResume }) => {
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
    // never overwrites where they stopped last time. Nor before onReady, which
    // may still have to move a playlist to the saved place.
    let isReady = false;
    let hasPlayed = false;
    const save = createProgressSaver(onProgress);

    const report = ({ ended = false, final = false } = {}) => {
      if (!isReady || !hasPlayed || !player?.getCurrentTime) return;
      const snapshot = progressSnapshot({
        kind: video.kind,
        position: player.getCurrentTime(),
        duration: player.getDuration(),
        playlistIndex: isPlaylist ? player.getPlaylistIndex() : 0,
        playlistLength: isPlaylist ? player.getPlaylist()?.length ?? 0 : 0,
        ended,
      });
      save(snapshot, { final });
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
              isReady = true;
              const state = player.getPlayerState();
              // `start` in the address does not work for playlists.
              const target = isPlaylist && resume
                ? reachablePoint(resume, player.getPlaylist()?.length ?? 0)
                : null;

              if (!target) {
                if (state === YT.PlayerState.PLAYING) startPlaying();
                return;
              }

              const request = {
                listType: 'playlist',
                list: video.youtubeId,
                index: target.playlistIndex,
                startSeconds: target.positionSeconds,
              };
              // Play may have been pressed before this script was ready. Then
              // jump to the saved place, and save nothing until it is playing.
              if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING) {
                stopTimer();
                hasPlayed = false;
                player.loadPlaylist(request);
              } else {
                player.cuePlaylist(request);
              }
              onPlaylistResume(target);
            },
            onStateChange: ({ data }) => {
              if (data === YT.PlayerState.PLAYING) {
                onError(null);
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
  }, [video, onProgress, onError, onPlaylistResume]);

  return <div className="video-player" ref={hostRef} />;
};

export default YouTubePlayer;
