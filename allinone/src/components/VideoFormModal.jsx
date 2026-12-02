import React, { useEffect, useRef, useState } from 'react';
import './VideoFormModal.css';
import { useAuth } from '../AuthContext';
import { Cross } from './ExamIcons.jsx';
import { MAX_VIDEO_TITLE_LENGTH, VIDEO_TOPICS } from '../utils/videos';
import { videoRequest } from '../utils/videosApi';

const TITLE_ID = 'video-form-title';

/** Admin dialog: add a YouTube link, or edit a library entry when `video` is given. */
const VideoFormModal = ({ video, onClose, onSaved }) => {
  const { token } = useAuth();
  const isEdit = Boolean(video);
  const dialogRef = useRef(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState(video?.title ?? '');
  const [topic, setTopic] = useState(video?.topic ?? 'other');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      // The dialog leaves the page with this component, so the browser cannot
      // hand focus back by itself.
      opener?.focus?.();
    };
  }, []);

  const canSubmit = !saving && (isEdit ? title.trim() !== '' : url.trim() !== '');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);

    const typedTitle = title.trim();
    const body = isEdit
      ? { title: typedTitle, topic }
      : { url: url.trim(), topic, ...(typedTitle ? { title: typedTitle } : {}) };

    try {
      const data = await videoRequest(token, isEdit ? `/${video.id}` : '', {
        method: isEdit ? 'PATCH' : 'POST',
        body,
      });
      onSaved(data.video);
    } catch (requestError) {
      setError(requestError.message);
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="video-form"
      aria-labelledby={TITLE_ID}
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onClose();
      }}
      onClose={() => {
        // Browsers may force-close on a repeated Escape; keep the page in step.
        if (!dialogRef.current?.open) onClose();
      }}
    >
      <form className="video-form-body" onSubmit={handleSubmit}>
        <h2 className="as-title" id={TITLE_ID}>{isEdit ? 'Edit video' : 'Add a video'}</h2>

        {!isEdit && (
          <label className="as-field">
            <span className="as-field__label">YouTube link</span>
            <input
              className="as-field__input"
              type="text"
              inputMode="url"
              autoComplete="off"
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
            />
            <span className="video-form-hint">A single video or a playlist page. Private videos cannot be shown.</span>
          </label>
        )}

        <label className="as-field">
          <span className="as-field__label">{isEdit ? 'Title' : 'Title (optional)'}</span>
          <input
            className="as-field__input"
            type="text"
            maxLength={MAX_VIDEO_TITLE_LENGTH}
            placeholder={isEdit ? '' : 'Filled in from YouTube'}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>

        <label className="as-field">
          <span className="as-field__label">Topic</span>
          <select className="as-field__input" value={topic} onChange={(event) => setTopic(event.target.value)}>
            {VIDEO_TOPICS.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
          </select>
        </label>

        {error && (
          <div className="as-alert as-alert--error" role="alert">
            <span className="as-alert__icon"><Cross /></span>
            <span>
              <span className="as-visually-hidden">Error: </span>
              {error}
            </span>
          </div>
        )}

        <div className="video-form-actions">
          <button type="button" className="as-btn as-btn--secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="as-btn as-btn--primary" disabled={!canSubmit}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add video'}
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default VideoFormModal;
