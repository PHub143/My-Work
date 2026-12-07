import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import './Videos.css';
import { useAuth } from '../AuthContext';
import Spinner from '../components/Spinner';
import VideoFormModal from '../components/VideoFormModal';
import { Check, Clock, Cross, Plus } from '../components/ExamIcons.jsx';
import {
  VIDEO_LISTS,
  filterVideos,
  progressBadge,
  topicOptions,
  videoListId,
  videosInList,
} from '../utils/videos';
import { videoRequest } from '../utils/videosApi';
import { isAdmin } from '../utils/roles';

const PlayMark = () => (
  <svg width="32" height="32" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 5l8 5-8 5z" />
  </svg>
);

const ErrorAlert = ({ children }) => (
  <div className="as-alert as-alert--error" role="alert">
    <span className="as-alert__icon"><Cross /></span>
    <span>
      <span className="as-visually-hidden">Error: </span>
      {children}
    </span>
  </div>
);

const VideoCard = ({ video, canManage, confirming, busy, onEdit, onAskDelete, onCancelDelete, onDelete }) => {
  const badge = progressBadge(video);
  // Set by "Keep", so focus goes back to the "Delete" it came from.
  const returnFocus = useRef(false);

  const takeBackFocus = (button) => {
    if (button && returnFocus.current) {
      returnFocus.current = false;
      button.focus();
    }
  };

  const keep = () => {
    returnFocus.current = true;
    onCancelDelete();
  };

  return (
    <li className="videos-card">
      <Link to={`/youtube/${video.id}`} className="videos-card-link">
        <span className="videos-thumb">
          {video.thumbnailUrl
            ? <img src={video.thumbnailUrl} alt="" loading="lazy" />
            : <PlayMark />}
          {badge?.percent != null && (
            <span className="videos-thumb-progress" aria-hidden="true">
              <span style={{ width: `${badge.percent}%` }} />
            </span>
          )}
        </span>
        <span className="videos-card-copy">
          <span className="videos-card-title">{video.title}</span>
          {video.authorName && <span className="videos-card-author">{video.authorName}</span>}
          <span className="videos-card-meta">
            {video.topic && <span className="as-tag">{video.topic}</span>}
            {video.kind === 'playlist' && <span className="as-tag">Playlist</span>}
            {badge && (
              <span className={`videos-status is-${badge.state}`}>
                {badge.state === 'watched' ? <Check /> : <Clock />}
                {badge.label}
              </span>
            )}
          </span>
        </span>
      </Link>

      {canManage && (
        <div className="videos-card-actions">
          {/* The keys stop React reusing the pressed "Delete" as the confirm. Focus
              and the old button position both go to "Keep", so a double tap or a
              held Enter can never delete. */}
          {confirming ? (
            <React.Fragment key="confirm">
              <span className="videos-card-question">Delete this video?</span>
              <button type="button" className="videos-card-action is-danger" onClick={onDelete} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete'}
              </button>
              <button type="button" className="videos-card-action" onClick={keep} disabled={busy} autoFocus>
                Keep
              </button>
            </React.Fragment>
          ) : (
            <React.Fragment key="actions">
              <button type="button" className="videos-card-action" onClick={onEdit} aria-label={`Edit ${video.title}`}>
                Edit
              </button>
              <button
                type="button"
                ref={takeBackFocus}
                className="videos-card-action"
                onClick={onAskDelete}
                aria-label={`Delete ${video.title}`}
              >
                Delete
              </button>
            </React.Fragment>
          )}
        </div>
      )}
    </li>
  );
};

const Videos = () => {
  const { token, user } = useAuth();
  const admin = isAdmin(user);
  // Kept in the address, so coming back from a video returns to the same list.
  const [searchParams, setSearchParams] = useSearchParams();
  const list = searchParams.get('list') === 'mine' ? 'mine' : 'library';
  // Everyone manages their own list; only admins manage the shared library.
  const canManage = list === 'mine' || admin;
  const [load, setLoad] = useState({ phase: 'loading', videos: [], error: null });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('all');
  const [form, setForm] = useState(null); // null, or { video, shared } (video null = add)
  const [confirmingId, setConfirmingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    videoRequest(token)
      .then((data) => {
        if (!cancelled) setLoad({ phase: 'ready', videos: data.videos ?? [], error: null });
      })
      .catch((error) => {
        if (!cancelled) setLoad({ phase: 'error', videos: [], error: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const retry = () => {
    setLoad({ phase: 'loading', videos: [], error: null });
    setAttempt((count) => count + 1);
  };

  const setVideos = (update) => setLoad((current) => ({ ...current, videos: update(current.videos) }));

  const showList = (next) => {
    setTopic('all');
    setConfirmingId(null);
    setActionError(null);
    setSearchParams(next === 'mine' ? { list: 'mine' } : {}, { replace: true });
  };

  const handleSaved = (saved) => {
    setVideos((videos) => (
      videos.some((video) => video.id === saved.id)
        ? videos.map((video) => (video.id === saved.id ? saved : video))
        : [saved, ...videos]
    ));
    // A new video would be hidden by an active filter, which looks like a failure.
    if (!form?.video) {
      setQuery('');
      showList(videoListId(saved));
    }
    setForm(null);
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    setActionError(null);
    try {
      await videoRequest(token, `/${id}`, { method: 'DELETE' });
      setVideos((videos) => videos.filter((video) => video.id !== id));
      setConfirmingId(null);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setDeletingId(null);
    }
  };

  const listed = videosInList(load.videos, list);
  // Each list has its own topics: the filter's and, for the dialog, the target list's.
  const formList = form?.video ? videoListId(form.video) : form?.shared ? 'library' : 'mine';
  const formTopics = topicOptions(videosInList(load.videos, formList));
  const topicTabs = [{ id: 'all', label: 'All' }, ...topicOptions(listed)];
  // A topic disappears with its last video; fall back to All instead of an empty list.
  const activeTopic = topicTabs.some((option) => option.id === topic) ? topic : 'all';
  const shown = filterVideos(listed, { topic: activeTopic, query });
  const isReady = load.phase === 'ready';
  const hasVideos = listed.length > 0;

  let emptyHint = 'Use “Add video” and paste a YouTube link.';
  if (list === 'mine') emptyHint += ' Only you will see it.';
  else if (!admin) emptyHint = 'Nothing is shared yet. “Add video” saves to My videos.';

  return (
    <div className="videos">
      <div className="videos-content">
        <header className="videos-header">
          <div className="videos-heading">
            <h1 className="as-display">YouTube</h1>
            <p className="videos-lead">Videos and playlists, watched right here.</p>
          </div>
          {isReady && (
            <button
              type="button"
              className="as-btn as-btn--primary"
              onClick={() => setForm({ video: null, shared: admin && list === 'library' })}
            >
              <Plus />
              Add video
            </button>
          )}
        </header>

        <div className="as-tabs videos-lists" role="group" aria-label="List">
          {VIDEO_LISTS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="as-tab"
              aria-pressed={list === option.id}
              onClick={() => showList(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>

        {actionError && <ErrorAlert>{actionError}</ErrorAlert>}

        {load.phase === 'loading' && (
          <div className="videos-state" aria-label="Loading videos" role="status">
            <Spinner />
          </div>
        )}

        {load.phase === 'error' && (
          <div className="videos-state">
            <ErrorAlert>{load.error}</ErrorAlert>
            <button type="button" className="as-btn as-btn--secondary" onClick={retry}>Retry</button>
          </div>
        )}

        {isReady && !hasVideos && (
          <div className="videos-state">
            <h2 className="as-title">No videos yet</h2>
            <p>{emptyHint}</p>
          </div>
        )}

        {isReady && hasVideos && (
          <>
            <div className="videos-toolbar">
              <input
                className="as-field__input videos-search"
                type="search"
                aria-label="Search videos"
                placeholder="Search by title or channel"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <div className="as-tabs videos-topics" role="group" aria-label="Topic">
                {topicTabs.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className="as-tab"
                    aria-pressed={activeTopic === option.id}
                    onClick={() => setTopic(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {shown.length === 0 ? (
              <div className="videos-state">
                <p>No videos match.</p>
                <button
                  type="button"
                  className="as-btn as-btn--secondary"
                  onClick={() => {
                    setQuery('');
                    setTopic('all');
                  }}
                >
                  Clear search and topic
                </button>
              </div>
            ) : (
              <ul className="videos-grid">
                {shown.map((video) => (
                  <VideoCard
                    key={video.id}
                    video={video}
                    canManage={canManage}
                    confirming={confirmingId === video.id}
                    busy={deletingId === video.id}
                    onEdit={() => setForm({ video })}
                    onAskDelete={() => {
                      setActionError(null);
                      setConfirmingId(video.id);
                    }}
                    onCancelDelete={() => setConfirmingId(null)}
                    onDelete={() => handleDelete(video.id)}
                  />
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {form && (
        <VideoFormModal
          video={form.video}
          shared={form.shared}
          topics={formTopics}
          onClose={() => setForm(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

export default Videos;
