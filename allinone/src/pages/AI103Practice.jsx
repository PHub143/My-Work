import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './AI103.css';
import { Check, Cross } from '../components/ExamIcons.jsx';
import q1AnswerArea from '../assets/ai103/q1-answer-area.png';
import q1AnswerAreaBlank from '../assets/ai103/q1-answer-area-blank.png';
import q4AnswerArea from '../assets/ai103/q4-answer-area.png';
import q4AnswerAreaBlank from '../assets/ai103/q4-answer-area-blank.png';
import q5AnswerArea from '../assets/ai103/q5-answer-area.png';
import q5AnswerAreaBlank from '../assets/ai103/q5-answer-area-blank.png';
import q6AnswerArea from '../assets/ai103/q6-answer-area.png';
import q6AnswerAreaBlank from '../assets/ai103/q6-answer-area-blank.png';
import q7AnswerArea from '../assets/ai103/q7-answer-area.png';
import q7AnswerAreaBlank from '../assets/ai103/q7-answer-area-blank.png';
import q8AnswerArea from '../assets/ai103/q8-answer-area.png';
import q8AnswerAreaBlank from '../assets/ai103/q8-answer-area-blank.png';
import q11AnswerArea from '../assets/ai103/q11-answer-area.png';
import q11AnswerAreaBlank from '../assets/ai103/q11-answer-area-blank.png';
import q15AnswerArea from '../assets/ai103/q15-answer-area.png';
import q15AnswerAreaBlank from '../assets/ai103/q15-answer-area-blank.png';
import q18AnswerArea from '../assets/ai103/q18-answer-area.png';
import q18AnswerAreaBlank from '../assets/ai103/q18-answer-area-blank.png';
import q20AnswerArea from '../assets/ai103/q20-answer-area.png';
import q20AnswerAreaBlank from '../assets/ai103/q20-answer-area-blank.png';
import q30AnswerArea from '../assets/ai103/q30-answer-area.png';
import q30AnswerAreaBlank from '../assets/ai103/q30-answer-area-blank.png';
import q32AnswerArea from '../assets/ai103/q32-answer-area.png';
import q32AnswerAreaBlank from '../assets/ai103/q32-answer-area-blank.png';
import q37AnswerArea from '../assets/ai103/q37-answer-area.png';
import q37AnswerAreaBlank from '../assets/ai103/q37-answer-area-blank.png';
import q49AnswerAreaBlank from '../assets/ai103/q49-answer-area-blank.png';
import q66AnswerArea from '../assets/ai103/q66-answer-area.png';
import q66AnswerAreaBlank from '../assets/ai103/q66-answer-area-blank.png';
import q68AnswerArea from '../assets/ai103/q68-answer-area.png';
import q68AnswerAreaBlank from '../assets/ai103/q68-answer-area-blank.png';
import q71AnswerArea from '../assets/ai103/q71-answer-area.png';
import q71AnswerAreaBlank from '../assets/ai103/q71-answer-area-blank.png';
import q79AnswerArea from '../assets/ai103/q79-answer-area.png';
import q79AnswerAreaBlank from '../assets/ai103/q79-answer-area-blank.png';
import q86AnswerArea from '../assets/ai103/q86-answer-area.png';
import q86AnswerAreaBlank from '../assets/ai103/q86-answer-area-blank.png';
import q92AnswerArea from '../assets/ai103/q92-answer-area.png';
import q92AnswerAreaBlank from '../assets/ai103/q92-answer-area-blank.png';
import q93AnswerArea from '../assets/ai103/q93-answer-area.png';
import q93AnswerAreaBlank from '../assets/ai103/q93-answer-area-blank.png';
import q94AnswerArea from '../assets/ai103/q94-answer-area.png';
import q94AnswerAreaBlank from '../assets/ai103/q94-answer-area-blank.png';
import q95AnswerArea from '../assets/ai103/q95-answer-area.png';
import q95AnswerAreaBlank from '../assets/ai103/q95-answer-area-blank.png';
import q98AnswerArea from '../assets/ai103/q98-answer-area.png';
import q98AnswerAreaBlank from '../assets/ai103/q98-answer-area-blank.png';
import q99AnswerArea from '../assets/ai103/q99-answer-area.png';
import q99AnswerAreaBlank from '../assets/ai103/q99-answer-area-blank.png';
import q101Exhibit from '../assets/ai103/q101-exhibit.png';
import q101AnswerArea from '../assets/ai103/q101-answer-area.png';
import q101AnswerAreaBlank from '../assets/ai103/q101-answer-area-blank.png';
import q103AnswerArea from '../assets/ai103/q103-answer-area.png';
import q103AnswerAreaBlank from '../assets/ai103/q103-answer-area-blank.png';
import q104AnswerArea from '../assets/ai103/q104-answer-area.png';
import q104AnswerAreaBlank from '../assets/ai103/q104-answer-area-blank.png';
import q107Exhibit from '../assets/ai103/q107-exhibit.png';
import q107AnswerArea from '../assets/ai103/q107-answer-area.png';
import q107AnswerAreaBlank from '../assets/ai103/q107-answer-area-blank.png';
import q108AnswerArea from '../assets/ai103/q108-answer-area.png';
import q108AnswerAreaBlank from '../assets/ai103/q108-answer-area-blank.png';
import q112AnswerArea from '../assets/ai103/q112-answer-area.png';
import q112AnswerAreaBlank from '../assets/ai103/q112-answer-area-blank.png';
import q113AnswerArea from '../assets/ai103/q113-answer-area.png';
import q113AnswerAreaBlank from '../assets/ai103/q113-answer-area-blank.png';
import q114Exhibit from '../assets/ai103/q114-exhibit.png';
import q114AnswerArea from '../assets/ai103/q114-answer-area.png';
import q114AnswerAreaBlank from '../assets/ai103/q114-answer-area-blank.png';
import q117AnswerArea from '../assets/ai103/q117-answer-area.png';
import q117AnswerAreaBlank from '../assets/ai103/q117-answer-area-blank.png';
import { withLearningContent } from '../components/LearningContentGate';
import { loadAiTrack } from '../utils/learningContentApi';
import { multipleChoiceExhibitConfigs, visualCodeHotspotConfigs } from '../data/ai103ExhibitConfigs';
import { ExhibitTable, ExhibitCode, CodeWithBlanks, HotspotFields, ReferenceLinks } from './ai103Exhibits';
import {
  createPracticeSession,
  getPracticeControlConfig,
  getPracticeQuestionDisplayParts,
  getPracticeResultSummary,
  getPracticeSessionResults,
  isCaseStudyQuestion,
  parsePracticeQuestionNumbers,
} from '../utils/learning';

const practiceVisualConfigs = {
  1: { blankImage: q1AnswerAreaBlank, solvedImage: q1AnswerArea, label: 'Answer area' },
  4: { blankImage: q4AnswerAreaBlank, solvedImage: q4AnswerArea, label: 'Answer area' },
  5: { blankImage: q5AnswerAreaBlank, solvedImage: q5AnswerArea, label: 'Answer area' },
  6: { blankImage: q6AnswerAreaBlank, solvedImage: q6AnswerArea, label: 'Answer area' },
  7: { blankImage: q7AnswerAreaBlank, solvedImage: q7AnswerArea, label: 'Answer area' },
  8: { blankImage: q8AnswerAreaBlank, solvedImage: q8AnswerArea, label: 'Answer area' },
  11: { blankImage: q11AnswerAreaBlank, solvedImage: q11AnswerArea, label: 'Answer area' },
  15: { blankImage: q15AnswerAreaBlank, solvedImage: q15AnswerArea, label: 'Answer area' },
  18: { blankImage: q18AnswerAreaBlank, solvedImage: q18AnswerArea, label: 'Answer area' },
  20: { blankImage: q20AnswerAreaBlank, solvedImage: q20AnswerArea, label: 'Answer area' },
  30: { blankImage: q30AnswerAreaBlank, solvedImage: q30AnswerArea, label: 'Answer area' },
  32: { blankImage: q32AnswerAreaBlank, solvedImage: q32AnswerArea, label: 'Answer area' },
  35: { label: 'Answer area' },
  37: { blankImage: q37AnswerAreaBlank, solvedImage: q37AnswerArea, label: 'Answer area' },
  40: { label: 'Answer area' },
  49: { blankImage: q49AnswerAreaBlank, solvedImage: null, label: 'Answer area' },
  66: { blankImage: q66AnswerAreaBlank, solvedImage: q66AnswerArea, label: 'Answer area' },
  68: { blankImage: q68AnswerAreaBlank, solvedImage: q68AnswerArea, label: 'Answer area' },
  71: { blankImage: q71AnswerAreaBlank, solvedImage: q71AnswerArea, label: 'Answer area' },
  79: { blankImage: q79AnswerAreaBlank, solvedImage: q79AnswerArea, label: 'Answer area' },
  86: { blankImage: q86AnswerAreaBlank, solvedImage: q86AnswerArea, label: 'Answer area' },
  92: { blankImage: q92AnswerAreaBlank, solvedImage: q92AnswerArea, label: 'Answer area' },
  93: { blankImage: q93AnswerAreaBlank, solvedImage: q93AnswerArea, label: 'Answer area' },
  94: { blankImage: q94AnswerAreaBlank, solvedImage: q94AnswerArea, label: 'Answer area' },
  95: { blankImage: q95AnswerAreaBlank, solvedImage: q95AnswerArea, label: 'Answer area' },
  98: { blankImage: q98AnswerAreaBlank, solvedImage: q98AnswerArea, label: 'Answer area' },
  99: { blankImage: q99AnswerAreaBlank, solvedImage: q99AnswerArea, label: 'Answer area' },
  101: {
    blankImage: q101AnswerAreaBlank,
    solvedImage: q101AnswerArea,
    label: 'Answer area',
    exhibitImage: q101Exhibit,
    exhibitLabel: 'Exhibit',
  },
  103: { blankImage: q103AnswerAreaBlank, solvedImage: q103AnswerArea, label: 'Answer area' },
  104: { blankImage: q104AnswerAreaBlank, solvedImage: q104AnswerArea, label: 'Answer area' },
  107: {
    blankImage: q107AnswerAreaBlank,
    solvedImage: q107AnswerArea,
    label: 'Answer area',
    exhibitImage: q107Exhibit,
    exhibitLabel: 'Exhibit',
  },
  108: { blankImage: q108AnswerAreaBlank, solvedImage: q108AnswerArea, label: 'Answer area' },
  112: { blankImage: q112AnswerAreaBlank, solvedImage: q112AnswerArea, label: 'Answer area' },
  113: { blankImage: q113AnswerAreaBlank, solvedImage: q113AnswerArea, label: 'Answer area' },
  114: {
    blankImage: q114AnswerAreaBlank,
    solvedImage: q114AnswerArea,
    label: 'Answer area',
    exhibitImage: q114Exhibit,
    exhibitLabel: 'Exhibit',
  },
  117: { blankImage: q117AnswerAreaBlank, solvedImage: q117AnswerArea, label: 'Answer area' },
};

function formatDifficulty(difficulty) {
  const labels = {
    easy: 'Easy',
    normal: 'Normal',
    hard: 'Hard',
    'extra-hard': 'Extra Hard',
  };

  return labels[difficulty] || difficulty;
}

function difficultyClassName(difficulty) {
  return `mode-${difficulty || 'easy'}`;
}

function formatPracticeDuration(minutes) {
  return minutes ? `${minutes}-minute limit` : 'No time limit';
}

function formatPracticeHintPolicy(session) {
  return session.answerAreaHintsEnabled === false ? ' Answer-area hints hidden.' : '';
}

function formatRemainingTime(seconds) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, '0')}:${String(remainingSeconds).padStart(2, '0')}`;
}

function hasSelection(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') {
    return Object.values(value).every(Boolean);
  }
  return Boolean(value?.trim());
}

function PracticeStructuredControls({
  controlConfig,
  questionNumber,
  selectedValue,
  isSubmitted,
  onSelectionChange,
}) {
  if (!controlConfig) return null;

  if (controlConfig.type === 'dropdowns') {
    return (
      <div className="ai103-practice-structured ai103-practice-dropdowns">
        {controlConfig.controls.map((control) => {
          const selected = selectedValue?.[control.id] || '';
          const correct = controlConfig.correct[control.id];
          const isCorrect = isSubmitted && selected === correct;
          const isIncorrect = isSubmitted && selected && selected !== correct;

          return (
            <label
              className={[
                'ai103-practice-control-row',
                isCorrect ? 'correct' : '',
                isIncorrect ? 'incorrect' : '',
              ].filter(Boolean).join(' ')}
              key={control.id}
            >
              <span>{control.label}</span>
              <select
                value={selected}
                disabled={isSubmitted}
                onChange={(event) => onSelectionChange(questionNumber, {
                  controlId: control.id,
                  value: event.target.value,
                })}
              >
                <option value="">Choose an answer</option>
                {control.options.map((option) => (
                  <option value={option} key={option}>{option}</option>
                ))}
              </select>
              {isCorrect ? (
                <span className="ai103-option-status">
                  <Check size={16} />
                  Correct
                </span>
              ) : null}
              {isIncorrect ? (
                <span className="ai103-option-status">
                  <Cross size={16} />
                  Incorrect · correct value: {correct}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
    );
  }

  return (
    <div className="ai103-practice-structured" role="group" aria-label={`Question ${questionNumber} answer rows`}>
      {controlConfig.controls.map((control) => {
        const selected = selectedValue?.[control.id] || '';
        const correct = controlConfig.correct[control.id];

        return (
          <div className="ai103-practice-radio-row" key={control.id}>
            <p>{control.label}</p>
            <div className="ai103-practice-radio-options">
              {control.options.map((option) => {
                const isSelected = selected === option;
                const isCorrect = isSubmitted && option === correct;
                const isIncorrect = isSubmitted && isSelected && option !== correct;

                return (
                  <label
                    className={[
                      isSelected ? 'selected' : '',
                      isCorrect ? 'correct' : '',
                      isIncorrect ? 'incorrect' : '',
                    ].filter(Boolean).join(' ')}
                    key={option}
                  >
                    <input
                      type="radio"
                      name={`practice-question-${questionNumber}-${control.id}`}
                      value={option}
                      checked={isSelected}
                      disabled={isSubmitted}
                      onChange={() => onSelectionChange(questionNumber, {
                        controlId: control.id,
                        value: option,
                      })}
                    />
                    <span>{option}</span>
                    {isCorrect ? (
                      <span className="ai103-option-status">
                        <Check size={16} />
                        Correct
                      </span>
                    ) : null}
                    {isIncorrect ? (
                      <span className="ai103-option-status">
                        <Cross size={16} />
                        Incorrect
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PracticeOptionList({
  question,
  parts,
  controlConfig,
  selectedValue,
  isSubmitted,
  onSelectionChange,
}) {
  if (controlConfig) {
    return (
      <PracticeStructuredControls
        controlConfig={controlConfig}
        questionNumber={question.number}
        selectedValue={selectedValue}
        isSubmitted={isSubmitted}
        onSelectionChange={onSelectionChange}
      />
    );
  }

  if (!parts.options.length) {
    return (
      <label className="ai103-practice-written">
        <span>Your response</span>
        <textarea
          value={selectedValue || ''}
          onChange={(event) => onSelectionChange(question.number, event.target.value)}
          placeholder="Type your answer for this hotspot or drag-drop item."
          disabled={isSubmitted}
        />
      </label>
    );
  }

  return (
    <div
      className={`ai103-practice-options${isSubmitted ? ' is-checked' : ''}`}
      role="group"
      aria-label={`Question ${question.number} options`}
    >
      {parts.options.map((option) => {
        const selected = (selectedValue || []).includes(option.key);
        const correct = parts.answerSelections.includes(option.key);
        const optionClass = [
          'ai103-practice-option',
          selected ? 'selected' : '',
          isSubmitted && correct ? 'correct' : '',
          isSubmitted && selected && !correct ? 'incorrect' : '',
        ].filter(Boolean).join(' ');

        return (
          <label className={optionClass} key={option.key}>
            <input
              type={parts.allowsMultipleSelections ? 'checkbox' : 'radio'}
              name={`practice-question-${question.number}`}
              value={option.key}
              checked={selected}
              disabled={isSubmitted}
              onChange={() => onSelectionChange(question.number, option.key)}
            />
            <span className="ai103-option-key">
              {isSubmitted && correct ? <Check size={16} /> : isSubmitted && selected ? <Cross size={16} /> : option.key}
            </span>
            <span>{option.text}</span>
            {isSubmitted && correct ? <span className="ai103-option-status">Correct answer</span> : null}
            {isSubmitted && selected && !correct ? (
              <span className="ai103-option-status">Incorrect · your answer</span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}

const AI103Practice = ({ content: ai103Content }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const difficulty = location.state?.difficulty || 'easy';
  const scope = location.state?.scope || 'all';
  const questionNumbers = location.state?.questionNumbers || parsePracticeQuestionNumbers(location.search);
  const questions = useMemo(() => {
    const allQuestions = (ai103Content.questions || []).filter(
      (question) => !question.tags?.includes('fundamentals'),
    );
    return scope === 'original' ? allQuestions.filter((question) => question.number <= 65) : allQuestions;
  }, [ai103Content, scope]);
  const buildPracticeSession = () => createPracticeSession(questions, {
    difficulty,
    questionNumbers,
  });
  const [session, setSession] = useState(buildPracticeSession);
  const [remainingSeconds, setRemainingSeconds] = useState(() => (
    session.timeLimitMinutes ? session.timeLimitMinutes * 60 : null
  ));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selections, setSelections] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [showResultsModal, setShowResultsModal] = useState(false);
  const currentQuestion = session.questions[currentIndex];
  const currentParts = currentQuestion ? getPracticeQuestionDisplayParts(currentQuestion) : null;
  const controlConfig = currentQuestion ? getPracticeControlConfig(currentQuestion.number) : null;
  const visualConfig = currentQuestion ? practiceVisualConfigs[currentQuestion.number] : null;
  const exhibitConfig = currentQuestion ? multipleChoiceExhibitConfigs[currentQuestion.number] : null;
  const codeHotspotConfig = currentQuestion ? visualCodeHotspotConfigs[currentQuestion.number] : null;
  const showAnswerAreaHint = Boolean(visualConfig && session.answerAreaHintsEnabled);
  const answeredCount = session.questions.filter((question) => hasSelection(selections[question.number])).length;
  const firstStandaloneIndex = session.questions.findIndex((question) => !isCaseStudyQuestion(question.number));
  const hasCaseStudyPart = session.questions.some((question) => isCaseStudyQuestion(question.number));
  const hasStandalonePart = firstStandaloneIndex !== -1;
  const currentPartLabel = currentQuestion && hasCaseStudyPart && hasStandalonePart
    ? (isCaseStudyQuestion(currentQuestion.number) ? 'Part 1 · Case study' : 'Part 2 · Standalone Questions')
    : null;
  const results = isSubmitted ? getPracticeSessionResults(session.questions, selections) : null;
  const resultSummary = results ? getPracticeResultSummary(results) : null;
  const autoScoredTotal = resultSummary?.autoScoredTotal || 0;
  const manualReviewTotal = resultSummary?.manualReviewTotal || 0;

  useEffect(() => {
    if (!session.timeLimitMinutes || isSubmitted) return undefined;
    if (remainingSeconds <= 0) return undefined;

    const timerId = window.setInterval(() => {
      setRemainingSeconds((currentSeconds) => {
        const nextSeconds = Math.max(0, currentSeconds - 1);

        if (nextSeconds === 0) {
          window.clearInterval(timerId);
          setIsSubmitted(true);
          setShowResultsModal(true);
        }

        return nextSeconds;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isSubmitted, remainingSeconds, session.timeLimitMinutes]);

  const updateSelection = (questionNumber, optionKeyOrText) => {
    if (isSubmitted) return;

    setSelections((currentSelections) => {
      if (!currentParts?.options.length) {
        if (getPracticeControlConfig(questionNumber)) {
          return {
            ...currentSelections,
            [questionNumber]: {
              ...(currentSelections[questionNumber] || {}),
              [optionKeyOrText.controlId]: optionKeyOrText.value,
            },
          };
        }

        return {
          ...currentSelections,
          [questionNumber]: optionKeyOrText,
        };
      }

      const existing = currentSelections[questionNumber] || [];
      if (currentParts.allowsMultipleSelections) {
        return {
          ...currentSelections,
          [questionNumber]: existing.includes(optionKeyOrText)
            ? existing.filter((key) => key !== optionKeyOrText)
            : [...existing, optionKeyOrText],
        };
      }

      return {
        ...currentSelections,
        [questionNumber]: [optionKeyOrText],
      };
    });
  };

  const goToQuestion = (nextIndex) => {
    setCurrentIndex(Math.max(0, Math.min(session.questions.length - 1, nextIndex)));
  };

  const submitPracticeTest = () => {
    setIsSubmitted(true);
    setShowResultsModal(true);
  };

  const retryPracticeTest = () => {
    const nextSession = buildPracticeSession();
    setSession(nextSession);
    setRemainingSeconds(nextSession.timeLimitMinutes ? nextSession.timeLimitMinutes * 60 : null);
    setSelections({});
    setCurrentIndex(0);
    setIsSubmitted(false);
    setShowResultsModal(false);
  };

  if (!currentQuestion || !currentParts) {
    return (
      <main className="ai103-container">
        <div className="ai103-content">
          <div className="ai103-empty-state">
            <strong>No practice questions found</strong>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="ai103-container ai103-practice-page">
      <div className="ai103-content">
        {resultSummary && showResultsModal ? (
          <div className="ai103-practice-modal-backdrop" role="presentation">
            <section
              className="ai103-practice-modal ai103-practice-result-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ai103-practice-result-title"
              aria-describedby="ai103-practice-result-detail"
            >
              <div className="ai103-practice-modal-header">
                <span>Test result</span>
                <button type="button" onClick={() => setShowResultsModal(false)} aria-label="Close result popup">
                  <Cross />
                </button>
              </div>
              <h2 id="ai103-practice-result-title">{resultSummary.title}</h2>
              <div className="ai103-practice-score-grid" aria-label="Practice score summary">
                <div>
                  <strong>{resultSummary.correctCount}</strong>
                  <span>Correct</span>
                </div>
                <div>
                  <strong>{resultSummary.autoScoredTotal}</strong>
                  <span>Auto scored</span>
                </div>
                <div>
                  <strong>{resultSummary.manualReviewTotal}</strong>
                  <span>Manual review</span>
                </div>
              </div>
              <p id="ai103-practice-result-detail" className="ai103-practice-result-detail">
                {resultSummary.detail}
              </p>
              <div className="ai103-practice-modal-actions">
                <button type="button" onClick={() => setShowResultsModal(false)}>
                  Review answers
                </button>
                <button type="button" className="primary" onClick={retryPracticeTest}>
                  Retry test
                </button>
              </div>
            </section>
          </div>
        ) : null}

        <header className="ai103-practice-header">
          <div>
            <div className="ai103-kicker">
              <span className="ai103-badge">AI-103 practice</span>
              <span className={`ai103-meta ai103-mode-meta ${difficultyClassName(session.difficulty)}`}>
                {formatDifficulty(session.difficulty)} mode
              </span>
            </div>
            <h1>
              Practice test
              <span>
                {session.questions.length} random questions from the {questions.length}-question AI-103{' '}
                {scope === 'original' ? 'original' : 'full'} learning set.{' '}
                {formatPracticeDuration(session.timeLimitMinutes)}.
                {formatPracticeHintPolicy(session)}
              </span>
            </h1>
          </div>
          <div className="ai103-practice-summary">
            <div className="ai103-practice-stat">
              <strong>{answeredCount}/{session.questions.length}</strong>
              <span>Answered</span>
            </div>
            {remainingSeconds !== null ? (
              <div className="ai103-practice-stat" role="timer" aria-label="Time left">
                <strong>{formatRemainingTime(remainingSeconds)}</strong>
                <span>Time left</span>
              </div>
            ) : null}
            {results ? (
              <div className="ai103-practice-stat">
                <strong>{results.scorePercent}%</strong>
                <span>Auto score</span>
              </div>
            ) : null}
          </div>
        </header>

        <section className="ai103-practice-shell">
          <aside className="ai103-practice-rail" aria-label="Practice question navigation">
            <h2>Questions</h2>
            {session.questions.map((question, index) => {
              const resultItem = results?.items.find((item) => item.questionNumber === question.number);
              // Visual questions have no auto-scored answer key: they need manual review.
              const isManual = Boolean(isSubmitted && resultItem && resultItem.correct.length === 0);
              const isRight = Boolean(isSubmitted && resultItem?.isCorrect);
              const isWrong = Boolean(isSubmitted && resultItem && !resultItem.isCorrect && !isManual);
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
                <React.Fragment key={`${question.number}-${index}`}>
                  {hasCaseStudyPart && hasStandalonePart && index === 0 ? (
                    <span className="ai103-practice-rail-label">Part 1 · Case study</span>
                  ) : null}
                  {hasCaseStudyPart && hasStandalonePart && index === firstStandaloneIndex ? (
                    <span className="ai103-practice-rail-label">Part 2 · Standalone</span>
                  ) : null}
                  <button
                    type="button"
                    className={buttonClass}
                    onClick={() => goToQuestion(index)}
                    aria-current={index === currentIndex ? 'page' : undefined}
                    aria-label={`Question ${index + 1}, ${stateWord}`}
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
                </React.Fragment>
              );
            })}
            {isSubmitted ? (
              <div className="ai103-practice-rail-legend">
                <span>Filled with a check: correct</span>
                <span>Struck through with a cross: incorrect</span>
                <span>Dashed with a question mark: needs manual review</span>
              </div>
            ) : null}
          </aside>

          <article className="ai103-practice-card">
            <div className="ai103-page-card-header">
              <span>Question {currentIndex + 1} of {session.questions.length}</span>
              <small>Source question {currentQuestion.number}</small>
            </div>

            <div className="ai103-question-type-row">
              {currentPartLabel ? <span>{currentPartLabel}</span> : null}
              {currentParts.type ? <span>{currentParts.type}</span> : null}
              <span>{controlConfig || currentParts.options.length ? 'Choose answer' : 'Written response'}</span>
            </div>

            <section className="ai103-final-prompt">
              <h2>Question</h2>
              {currentParts.promptParagraphs.map((paragraph, index) => (
                <p key={`${currentQuestion.number}-practice-prompt-${index}`}>{paragraph}</p>
              ))}
            </section>

            {exhibitConfig ? (
              <section className="ai103-answer-visual ai103-exhibit-panel">
                <div className="ai103-answer-visual-header">
                  <h2>{exhibitConfig.exhibitTitle}</h2>
                </div>
                {exhibitConfig.exhibitTable ? (
                  <ExhibitTable headers={exhibitConfig.exhibitTable.headers} rows={exhibitConfig.exhibitTable.rows} />
                ) : (
                  <ExhibitCode code={exhibitConfig.exhibitCode} />
                )}
              </section>
            ) : null}

            {codeHotspotConfig?.exhibitCode ? (
              <section className="ai103-answer-visual ai103-exhibit-panel">
                <div className="ai103-answer-visual-header">
                  <h2>Exhibit</h2>
                </div>
                <ExhibitCode code={codeHotspotConfig.exhibitCode} />
              </section>
            ) : null}

            {visualConfig?.exhibitImage ? (
              <section className="ai103-answer-visual ai103-exhibit-panel">
                <div className="ai103-answer-visual-header">
                  <h2>{visualConfig.exhibitLabel}</h2>
                </div>
                <img src={visualConfig.exhibitImage} alt={`Question ${currentQuestion.number} exhibit`} />
              </section>
            ) : null}

            {showAnswerAreaHint ? (
              <section className="ai103-answer-visual">
                <div className="ai103-answer-visual-header">
                  <h2>{visualConfig.label}</h2>
                </div>
                {codeHotspotConfig ? (
                  codeHotspotConfig.codeTemplate ? (
                    <CodeWithBlanks template={codeHotspotConfig.codeTemplate} blanks={codeHotspotConfig.codeBlanks} revealAnswer={false} />
                  ) : (
                    <HotspotFields fields={codeHotspotConfig.hotspotFields} revealAnswer={false} />
                  )
                ) : (
                  <img src={visualConfig.blankImage} alt={`Question ${currentQuestion.number} answer area`} />
                )}
              </section>
            ) : null}

            <PracticeOptionList
              question={currentQuestion}
              parts={currentParts}
              controlConfig={controlConfig}
              selectedValue={selections[currentQuestion.number]}
              isSubmitted={isSubmitted}
              onSelectionChange={updateSelection}
            />

            {isSubmitted ? (
              <section className="ai103-practice-review">
                <h2>Answer review</h2>
                {currentParts.answerSelections.length ? (
                  <p>
                    Correct answer: <strong>{currentParts.answerSelections.join(', ')}</strong>
                  </p>
                ) : controlConfig ? (
                  <p>
                    Correct answer: <strong>{controlConfig.controls.map((control) => controlConfig.correct[control.id]).join(', ')}</strong>
                  </p>
                ) : (
                  <p>This question uses a visual answer area. Compare your written response with the correct answer area and explanation.</p>
                )}
                {visualConfig?.solvedImage || codeHotspotConfig ? (
                  <div className="ai103-answer-visual ai103-answer-visual-solved">
                    <div className="ai103-answer-visual-header">
                      <h2>Correct answer area</h2>
                    </div>
                    {codeHotspotConfig ? (
                      codeHotspotConfig.codeTemplate ? (
                        <CodeWithBlanks template={codeHotspotConfig.codeTemplate} blanks={codeHotspotConfig.codeBlanks} revealAnswer />
                      ) : (
                        <HotspotFields fields={codeHotspotConfig.hotspotFields} revealAnswer />
                      )
                    ) : (
                      <img src={visualConfig.solvedImage} alt={`Question ${currentQuestion.number} correct answer area`} />
                    )}
                  </div>
                ) : null}
                {currentParts.explanationParagraphs.map((paragraph, index) => (
                  <p key={`${currentQuestion.number}-practice-explanation-${index}`}>{paragraph}</p>
                ))}
                <ReferenceLinks
                  references={currentQuestion.references}
                  headingId={`ai103-q${currentQuestion.number}-practice-references`}
                />
              </section>
            ) : null}

            {results ? (
              <section className="ai103-practice-results">
                <strong>{results.correctCount} of {autoScoredTotal} auto-scored correct</strong>
                <span>{manualReviewTotal} visual questions need manual review.</span>
              </section>
            ) : null}

            <div className="ai103-practice-actions">
              <button type="button" onClick={() => navigate('/learning/ai-103')}>
                Back to learning
              </button>
              {isSubmitted ? (
                <button type="button" onClick={retryPracticeTest}>
                  Retry test
                </button>
              ) : null}
              <button type="button" onClick={() => goToQuestion(currentIndex - 1)} disabled={currentIndex === 0}>
                Previous
              </button>
              <button type="button" onClick={() => goToQuestion(currentIndex + 1)} disabled={currentIndex === session.questions.length - 1}>
                Next
              </button>
              <button
                type="button"
                className="primary"
                onClick={submitPracticeTest}
                disabled={isSubmitted}
              >
                Submit test
              </button>
            </div>
          </article>
        </section>
      </div>
    </main>
  );
};

export default withLearningContent((token) => loadAiTrack(token, 'ai103'), AI103Practice);
