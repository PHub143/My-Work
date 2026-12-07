import React, { useEffect, useRef, useState } from 'react';
import './VideoFormModal.css';
import { useAuth } from '../AuthContext';
import { Cross } from './ExamIcons.jsx';
import {
  MAX_VIDEO_TITLE_LENGTH,
  MAX_VIDEO_TOPIC_LENGTH,
  cleanTopicName,
  findTopicOption,
} from '../utils/videos';
import { videoRequest } from '../utils/videosApi';

const TITLE_ID = 'video-form-title';
// The select value that opens the "new topic" field. Real topics are never this.
const NEW_TOPIC = '__new__';

/**
 * Add a YouTube link (to the shared library when `shared`), or edit `video` when given.
 * `topics` are the topics in use, as { id, label }; the admin picks one or types a new one.
 */
const VideoFormModal = ({ video, shared = false, topics, onClose, onSaved }) => {
  const { token } = useAuth();
  const isEdit = Boolean(video);
  const dialogRef = useRef(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState(video?.title ?? '');
  // '' is "Other": no topic.
  const [topic, setTopic] = useState(video?.topic ?? '');
  const [newTopic, setNewTopic] = useState('');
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

  const isNewTopic = topic === NEW_TOPIC;
  const typedTopic = cleanTopicName(newTopic);
  // A new name that matches a topic already in use joins that topic.
  const sameTopic = isNewTopic ? findTopicOption(topics, typedTopic) : null;
  const topicReady = !isNewTopic || typedTopic !== '';
  const canSubmit = !saving && topicReady && (isEdit ? title.trim() !== '' : url.trim() !== '');

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError(null);

    const typedTitle = title.trim();
    const chosenTopic = isNewTopic ? (sameTopic?.id ?? typedTopic) : topic || null;
    const body = isEdit
      ? { title: typedTitle, topic: chosenTopic }
      : { url: url.trim(), topic: chosenTopic, shared, ...(typedTitle ? { title: typedTitle } : {}) };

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
        <h2 className="as-title" id={TITLE_ID}>
          {isEdit ? 'Edit video' : shared ? 'Add to the library' : 'Add to My videos'}
        </h2>
        {!isEdit && (
          <p className="video-form-hint">
            {shared ? 'Everyone who signs in will see it.' : 'Only you will see it.'}
          </p>
        )}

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
            <option value="">Other</option>
            {topics.map((option) => (
              <option key={option.id} value={option.id}>{option.label}</option>
            ))}
            <option value={NEW_TOPIC}>New topic…</option>
          </select>
        </label>

        {isNewTopic && (
          <label className="as-field">
            <span className="as-field__label">New topic name</span>
            <input
              className="as-field__input"
              type="text"
              autoComplete="off"
              autoFocus
              maxLength={MAX_VIDEO_TOPIC_LENGTH}
              placeholder="For example, Music"
              value={newTopic}
              onChange={(event) => setNewTopic(event.target.value)}
            />
            {sameTopic && (
              <span className="video-form-hint">“{sameTopic.label}” already exists. This video will use it.</span>
            )}
          </label>
        )}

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
