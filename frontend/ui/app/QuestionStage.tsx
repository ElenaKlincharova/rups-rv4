'use client';

import { useEffect, useRef, useState } from 'react';
import { GameButton } from '@meridiani/components';
import type { QuestionFeedback } from '@meridiani/components';
import type { MixedQuestion } from '@/api/mixedTypes';
import { gameText } from './gameText';
import styles from './QuestionStage.module.css';

const text = gameText.question;

const isCoarsePointer = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

type QuestionStageProps = {
  question: MixedQuestion;
  questionLabel: string;
  selectedAnswer?: string;
  feedback?: QuestionFeedback;
  feedbackPrefix?: string;
  correctAnswer?: string;
  wrongGuess: string | null;
  isBusy: boolean;
  onSubmitMap: () => void;
  onSubmitText: (answer: string) => void;
  onSkip: () => void;
  onNext: () => void;
};

type TextAnswerProps = Pick<QuestionStageProps, 'wrongGuess' | 'isBusy' | 'onSubmitText' | 'onSkip'>;

function TextAnswer({ wrongGuess, isBusy, onSubmitText, onSkip }: TextAnswerProps) {
  const [answer, setAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = answer.trim();
  const isWrong = Boolean(wrongGuess) && wrongGuess === trimmed;

  const submit = () => {
    if (!trimmed || isBusy) return;
    onSubmitText(trimmed);
    inputRef.current?.focus();
    inputRef.current?.select();
  };

  return (
    <>
      {isWrong && (
        <p className={`${styles.message} ${styles.wrong}`} role="status">
          {text.wrongAnswer}
        </p>
      )}
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          ref={inputRef}
          className={styles.input}
          type="text"
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          aria-label={text.inputLabel}
          placeholder={text.placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="words"
          enterKeyHint="go"
          spellCheck={false}
          autoFocus={!isCoarsePointer()}
        />
        <GameButton type="submit" disabled={!trimmed || isBusy} onClick={submit} />
        <GameButton type="next" label={text.skipLabel} disabled={isBusy} onClick={onSkip} />
      </form>
    </>
  );
}

export default function QuestionStage({
  question,
  questionLabel,
  selectedAnswer,
  feedback,
  feedbackPrefix,
  correctAnswer,
  wrongGuess,
  isBusy,
  onSubmitMap,
  onSubmitText,
  onSkip,
  onNext,
}: QuestionStageProps) {
  const isAnswered = feedback !== undefined;
  const isMap = question.format === 'map';

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input, textarea, select, button, a, [role="button"]'))
      ) {
        return;
      }

      if (isAnswered) {
        event.preventDefault();
        onNext();
      } else if (isMap && selectedAnswer && !isBusy) {
        event.preventDefault();
        onSubmitMap();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAnswered, isMap, selectedAnswer, isBusy, onNext, onSubmitMap]);

  return (
    <section className={`${styles.panel} ${isAnswered ? styles.answered : ''}`}>
      <div className={styles.meta}>
        <span className={styles.eyebrow}>{questionLabel}</span>
        <span className={styles.badges}>
          <span className={styles.badge}>{isMap ? text.formatMap : text.formatText}</span>
          {question.imageUrl && <span className={styles.badge}>{text.formatImage}</span>}
        </span>
      </div>

      {question.imageUrl && (
        <img className={styles.image} src={question.imageUrl} alt={question.imageAlt ?? ''} draggable={false} />
      )}

      <h2 className={styles.question}>{question.prompt}</h2>
      {!isAnswered && question.hint && <p className={styles.hint}>{question.hint}</p>}
      {isAnswered && feedbackPrefix && correctAnswer && (
        <p className={`${styles.message} ${styles.result}`} role="status">
          {feedbackPrefix} <strong className={styles.correctAnswer}>{correctAnswer}</strong>
        </p>
      )}

      {isAnswered ? (
        <GameButton type="next" label={text.nextLabel} onClick={onNext} />
      ) : isMap ? (
        <>
          <p className={styles.selection}>{selectedAnswer ? `${text.selectedAnswerLabel} ${selectedAnswer}` : text.selectOnMapHint}</p>
          <GameButton
            type="submit"
            label={isBusy ? text.checkingAnswerLabel : text.submitLabel}
            disabled={!selectedAnswer || isBusy}
            onClick={onSubmitMap}
          />
        </>
      ) : (
        <TextAnswer key={question.id} wrongGuess={wrongGuess} isBusy={isBusy} onSubmitText={onSubmitText} onSkip={onSkip} />
      )}
    </section>
  );
}
