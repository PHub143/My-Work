import React, { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext';
import Spinner from './Spinner';

// Study content now comes from the API (signed-in users only), so pages that
// used to import it wait here until it has loaded. `load(token)` returns a
// promise; its value is passed to the page as the `content` prop.
//
// Usage: export default withLearningContent((token) => loadAiTrack(token, 'ai103'), AI103Page);
export function withLearningContent(load, Page) {
  function LearningContentGate(props) {
    const { token } = useAuth();
    const [attempt, setAttempt] = useState(0);
    // Each load is tagged with the token + attempt it was for, so a new
    // token or a retry shows the spinner again without a reset in the effect.
    const requestKey = `${token}|${attempt}`;
    const [result, setResult] = useState(null);

    useEffect(() => {
      let active = true;
      load(token).then(
        (content) => active && setResult({ key: requestKey, status: 'ready', content, error: null }),
        (error) => active && setResult({ key: requestKey, status: 'error', content: null, error }),
      );
      return () => {
        active = false;
      };
    }, [token, requestKey]);

    const state = result?.key === requestKey ? result : { status: 'loading' };

    if (state.status === 'loading') {
      return <Spinner />;
    }

    if (state.status === 'error') {
      return (
        <div className="learning-content-error">
          <div className="as-alert as-alert--error" role="alert">
            <span>
              <span className="as-visually-hidden">Error: </span>
              Couldn't load this page's content. {state.error?.message}
            </span>
          </div>
          <button type="button" className="as-btn as-btn--secondary" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      );
    }

    return <Page {...props} content={state.content} />;
  }

  LearningContentGate.displayName = `withLearningContent(${Page.displayName || Page.name || 'Page'})`;
  return LearningContentGate;
}
