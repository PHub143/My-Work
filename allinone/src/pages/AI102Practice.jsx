import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './AI103.css';
import { Check, Cross } from '../components/ExamIcons.jsx';
import { withLearningContent } from '../components/LearningContentGate';
import { loadAiTrack } from '../utils/learningContentApi';
import { answerKey, formatQuestionType, getAnswerText, getPdfPageUrl, getQuestionParts } from '../utils/ai102';

function shuffle(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function getQuestionCount(location) {
  const requested = Number(new URLSearchParams(location.search).get('questions'));
  return Number.isFinite(requested) && requested > 0 ? requested : 65;
}


function hasSelection(value) {
  return Array.isArray(value) ? value.length > 0 : Boolean(value?.trim?.() || value);
}

function PracticeOptions({ question, parts, value, disabled, onChange }) {
  if (!parts.options.length) {
    return (
      <label className="ai103-practice-written">
        <span>Your answer</span>
        <textarea value={value || ''} onChange={(event) => onChange(event.target.value)} disabled={disabled} rows={4} placeholder="Enter your answer or describe the answer-area selections" />
      </label>
    );
  }

  const multi = parts.answerLetters.length > 1;
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  return (
    <div
      className={`ai103-practice-options${disabled ? ' is-checked' : ''}`}
      role="group"
      aria-label={`Question ${question.number} options`}
    >
      {parts.options.map((option) => {
        const checked = selected.includes(option.letter);
        const correct = parts.answerLetters.includes(option.letter);
        const optionClass = [
          'ai103-practice-option',
          checked ? 'selected' : '',
          disabled && correct ? 'correct' : '',
          disabled && checked && !correct ? 'incorrect' : '',
        ].filter(Boolean).join(' ');
        return (
          <label className={optionClass} key={option.letter}>
            <input
              type={multi ? 'checkbox' : 'radio'}
              name={`ai102-question-${question.number}`}
              checked={checked}
              disabled={disabled}
              onChange={() => {
                if (multi) onChange(checked ? selected.filter((letter) => letter !== option.letter) : [...selected, option.letter]);
                else onChange(option.letter);
              }}
            />
            <span className="ai103-option-key">
              {disabled && correct ? <Check size={16} /> : disabled && checked ? <Cross size={16} /> : option.letter}
            </span>
            <span>{option.text}</span>
            {disabled && correct ? <span className="ai103-option-status">Correct answer</span> : null}
            {disabled && checked && !correct ? <span className="ai103-option-status">Incorrect · your answer</span> : null}
          </label>
        );
      })}
    </div>
  );
}

const AI102Practice = ({ content: ai102Content }) => {
  const activeQuestions = useMemo(
    () => ai102Content.questions.filter((question) => !question.deprecated),
    [ai102Content],
  );
  const location = useLocation();
  const navigate = useNavigate();
  const requestedCount = getQuestionCount(location);
  const [session, setSession] = useState(() => shuffle(activeQuestions).slice(0, Math.min(requestedCount, activeQuestions.length)));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selections, setSelections] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const currentQuestion = session[currentIndex];
  const currentParts = useMemo(() => getQuestionParts(currentQuestion), [currentQuestion]);
  const autoScored = session.filter((question) => answerKey(question)).length;
  const answeredCount = session.filter((question) => hasSelection(selections[question.number])).length;
  const results = useMemo(() => {
    if (!submitted) return null;
    const items = session.map((question) => {
      const expected = answerKey(question);
      const actual = Array.isArray(selections[question.number])
        ? [...selections[question.number]].sort().join('')
        : selections[question.number] || '';
      return { question, expected, actual, isCorrect: Boolean(expected) && expected === actual.split('').sort().join('') };
    });
    const scored = items.filter((item) => item.expected);
    const correct = scored.filter((item) => item.isCorrect).length;
    return { items, correct, scored: scored.length, percent: scored.length ? Math.round((correct / scored.length) * 100) : 0 };
  }, [session, selections, submitted]);

  const startNewSession = (count = requestedCount) => {
    setSession(shuffle(activeQuestions).slice(0, Math.min(count, activeQuestions.length)));
    setCurrentIndex(0);
    setSelections({});
    setSubmitted(false);
  };

  if (!currentQuestion) return null;

  return (
    <div className="ai103-container ai103-practice-page">
      <div className="ai103-content">
        <header className="ai103-practice-header">
          <div>
            <span className="ai103-badge">AI-102 practice</span>
            <h1>Designing and Implementing an Azure AI Solution</h1>
            <p>{session.length} random questions from the {activeQuestions.length}-question AI-102 learning set (deprecated-service questions excluded).</p>
          </div>
          <div className="ai103-practice-summary">
            <div className="ai103-practice-stat"><strong>{answeredCount}/{session.length}</strong><span>Answered</span></div>
            <div className="ai103-practice-stat"><strong>{autoScored}</strong><span>Auto-scored</span></div>
          </div>
        </header>

        <section className="ai103-practice-shell">
          <aside className="ai103-practice-rail" aria-label="AI-102 practice question navigation">
            <h2>Questions</h2>
            {session.map((question, index) => {
              const result = results?.items.find((item) => item.question.number === question.number);
              // Questions without an answer key cannot be auto-scored: they need manual review.
              const isManual = Boolean(result && !result.expected);
              const isRight = Boolean(result?.isCorrect);
              const isWrong = Boolean(result && result.expected && !result.isCorrect);
              const stateWord = isRight
                ? 'correct'
                : isWrong
                  ? 'incorrect'
                  : isManual
                    ? 'needs manual review'
                    : hasSelection(selections[question.number])
                      ? 'answered'
                      : 'not answered';
              const buttonClass = [
                index === currentIndex ? 'active' : '',
                hasSelection(selections[question.number]) ? 'answered' : '',
                isRight ? 'correct' : '',
                isWrong ? 'incorrect' : '',
                isManual ? 'manual' : '',
              ].filter(Boolean).join(' ');
              return (
                <button
                  key={`${question.number}-${index}`}
                  type="button"
                  className={buttonClass}
                  aria-current={index === currentIndex ? 'page' : undefined}
                  aria-label={`Question ${index + 1}, ${stateWord}`}
                  onClick={() => setCurrentIndex(index)}
                >
                  {index + 1}
                  {isRight ? <Check size={12} /> : null}
                  {isWrong ? <Cross size={12} /> : null}
                  {isManual ? (
                    <svg width="12" height="12" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M7.5 7.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M10 15v.5" />
                    </svg>
                  ) : null}
                </button>
              );
            })}
            {results ? (
              <div className="ai103-practice-rail-legend">
                <span>Filled with a check: correct</span>
                <span>Struck through with a cross: incorrect</span>
                <span>Dashed with a question mark: needs manual review</span>
              </div>
            ) : null}
          </aside>
          <article className="ai103-practice-card">
            <div className="ai103-page-card-header"><span>Question {currentIndex + 1} of {session.length}</span><small>Source question {currentQuestion.number}</small></div>
            <div className="ai103-question-type-row"><span>{formatQuestionType(currentQuestion.type)}</span><span>{currentParts.options.length ? 'Choose answer' : 'Written response'}</span></div>
            <section className="ai103-final-prompt">
              <h2>Question</h2>
              {currentParts.promptParagraphs.map((paragraph, index) => <p key={index} style={{ whiteSpace: 'pre-wrap' }}>{paragraph}</p>)}
              {currentParts.options.length ? <p className="ai102-practice-note">Select {currentParts.answerLetters.length > 1 ? 'all answers that apply' : 'one answer'}.</p> : null}
            </section>
            <section className="ai102-source-preview" aria-label={`PDF content for practice question ${currentQuestion.number}`}>
              <h3>PDF question page · page {currentQuestion.questionPage || currentQuestion.sourcePages[0]}</h3>
              <img src={getPdfPageUrl(currentQuestion.questionPage || currentQuestion.sourcePages[0])} alt={`PDF page for question ${currentQuestion.number}`} loading="lazy" />
              {currentQuestion.sourcePages.length > 1 ? (
                <details className="ai102-additional-pages" open>
                  <summary>Show additional PDF pages</summary>
                  {currentQuestion.sourcePages.filter((page) => page !== (currentQuestion.questionPage || currentQuestion.sourcePages[0])).map((page) => (
                    <figure key={page}><figcaption>PDF page {page}</figcaption><img src={getPdfPageUrl(page)} alt={`PDF page ${page} for question ${currentQuestion.number}`} loading="lazy" /></figure>
                  ))}
                </details>
              ) : null}
            </section>
            <PracticeOptions question={currentQuestion} parts={currentParts} value={selections[currentQuestion.number]} disabled={submitted} onChange={(value) => setSelections((previous) => ({ ...previous, [currentQuestion.number]: value }))} />

            {submitted ? (
              <section className="ai103-practice-review">
                <h2>Answer review</h2>
                <p>Correct answer: <strong style={{ whiteSpace: 'pre-wrap' }}>{getAnswerText(currentQuestion)}</strong></p>
                {currentParts.explanationParagraphs.map((paragraph, index) => <p key={index} style={{ whiteSpace: 'pre-wrap' }}>{paragraph}</p>)}
              </section>
            ) : null}
            {results ? <section className="ai103-practice-results"><strong>{results.correct} of {results.scored} auto-scored correct ({results.percent}%)</strong><span>{session.length - results.scored} questions need manual review.</span></section> : null}
            <div className="ai103-practice-actions">
              <button type="button" onClick={() => navigate('/learning/ai-102')}>Back to learning</button>
              <button type="button" onClick={() => setCurrentIndex((index) => Math.max(index - 1, 0))} disabled={currentIndex === 0}>Previous</button>
              <button type="button" onClick={() => setCurrentIndex((index) => Math.min(index + 1, session.length - 1))} disabled={currentIndex === session.length - 1}>Next</button>
              <button type="button" className="primary" onClick={() => setSubmitted(true)} disabled={submitted}>Submit test</button>
              {submitted ? <button type="button" onClick={() => startNewSession()}>New session</button> : null}
            </div>
          </article>
        </section>
      </div>
    </div>
  );
};

export default withLearningContent((token) => loadAiTrack(token, 'ai102'), AI102Practice);
