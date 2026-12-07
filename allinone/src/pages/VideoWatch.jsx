import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import './VideoWatch.css';
import { useAuth } from '../AuthContext';
import Spinner from '../components/Spinner';
import YouTubePlayer from '../components/YouTubePlayer';
import { ArrowLeft, Cross } from '../components/ExamIcons.jsx';
import {
  playerErrorMessage,
  resumeLabel,
  resumePoint,
  videoListId,
  watchUrl,
} from '../utils/videos';
import { videoRequest } from '../utils/videosApi';

const ErrorAlert = ({ children }) => (
  <div className="as-alert as-alert--error" role="alert">
    <span className="as-alert__icon"><Cross /></span>
    <span>
      <span className="as-visually-hidden">Error: </span>
      {children}
    </span>
  </div>
);

const Watch = ({ videoId }) => {
  const { token } = useAuth();
  const [load, setLoad] = useState({ phase: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [playerError, setPlayerError] = useState(null);
  const [playlistResume, setPlaylistResume] = useState(null);
  const path = `/${encodeURIComponent(videoId)}`;

  useEffect(() => {
    let cancelled = false;
    videoRequest(token, path)
      .then((data) => {
        if (!cancelled) setLoad({ phase: 'ready', video: data.video });
      })
      .catch((error) => {
        if (!cancelled) setLoad({ phase: error.status === 404 ? 'missing' : 'error', error: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [token, path, attempt]);

  const retry = () => {
    setLoad({ phase: 'loading' });
    setAttempt((count) => count + 1);
  };

  // The player decides what to do when this fails; it never interrupts watching.
  // keepalive: a save made just before the tab closes must still arrive.
  const saveProgress = useCallback(
    (progress) =>
      videoRequest(token, `${path}/progress`, { method: 'PUT', body: progress, keepalive: true }),
    [token, path],
  );

  const { video } = load;
  // A single video carries its start time in the player's address. A playlist is
  // only moved by the player script, so its note waits until that has happened.
  const resume = video?.kind === 'video' ? resumePoint(video) : playlistResume;

  return (
    <div className="video-watch">
      <div className="video-watch-content">
        <Link
          to={videoListId(video) === 'mine' ? '/youtube?list=mine' : '/youtube'}
          className="video-watch-back"
        >
          <ArrowLeft />
          All videos
        </Link>

        {load.phase === 'loading' && (
          <div className="video-watch-state" aria-label="Loading video" role="status">
            <Spinner />
          </div>
        )}

        {load.phase === 'missing' && (
          <div className="video-watch-state">
            <h1 className="as-headline">Video not found</h1>
            <p>It may have been removed.</p>
          </div>
        )}

        {load.phase === 'error' && (
          <div className="video-watch-state">
            <ErrorAlert>{load.error}</ErrorAlert>
            <button type="button" className="as-btn as-btn--secondary" onClick={retry}>Retry</button>
          </div>
        )}

        {video && (
          <>
            <YouTubePlayer
              video={video}
              onProgress={saveProgress}
              onError={setPlayerError}
              onPlaylistResume={setPlaylistResume}
            />

            {playerError !== null && <ErrorAlert>{playerErrorMessage(playerError)}</ErrorAlert>}

            <header className="video-watch-header">
              <span className="video-watch-tags">
                {video.topic && <span className="as-tag">{video.topic}</span>}
                {video.kind === 'playlist' && <span className="as-tag">Playlist</span>}
              </span>
              <h1 className="as-headline">{video.title}</h1>
              {video.authorName && <p className="video-watch-author">{video.authorName}</p>}
              {resume && <p className="video-watch-note">Starts where you stopped: {resumeLabel(resume)}.</p>}
            </header>

            <p className="video-watch-source">
              {/* rel="noopener" only: YouTube needs the referrer. */}
              <a href={watchUrl(video)} target="_blank" rel="noopener">Watch on YouTube</a>
              <span>Video played by YouTube.</span>
            </p>
          </>
        )}
      </div>
    </div>
  );
};

// Keyed on the id so each video starts with a clean state and a new player.
const VideoWatch = () => {
  const { videoId } = useParams();
  return <Watch key={videoId} videoId={videoId} />;
};

export default VideoWatch;
